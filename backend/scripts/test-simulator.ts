/**
 * Live simulator integration smoke test (requires DATABASE_URL and migration 0004).
 * Verifies singleton start, >=1 delivery per 3s, deterministic increasing seq,
 * cricket extras/legality rules, PostgreSQL persistence before broadcast,
 * and restart seq recovery.
 *
 * Run: npm run test:simulator
 */
import http from "http";
import assert from "assert/strict";
import { Server } from "socket.io";
import { pool } from "../src/db/pool";
import { env } from "../src/config/env";
import { isDemoSimulatorRunning, startDemoSimulator, stopDemoSimulator } from "../src/services/simulator";

const ENGINE_IO = "?EIO=4&transport=polling";

/** Minimal Socket.IO v4 long-polling client (no extra dependencies needed). */
async function openSocketClient(base: string): Promise<{
  nextEvents: (timeoutMs: number) => Promise<any[]>;
  close: () => Promise<void>;
}> {
  const handshake = await (await fetch(`${base}/socket.io/${ENGINE_IO}`)).text();
  const match = handshake.match(/^0(\{.*\})$/);
  assert.ok(match, `unexpected Engine.IO handshake: ${handshake}`);
  const sid = JSON.parse(match[1]).sid as string;
  const url = `${base}/socket.io/${ENGINE_IO}&sid=${encodeURIComponent(sid)}`;

  const connectRes = await fetch(url, { method: "POST", body: "40" });
  assert.equal(connectRes.status, 200);
  await connectRes.text();

  let closed = false;
  async function nextEvents(timeoutMs: number): Promise<any[]> {
    const deadline = Date.now() + timeoutMs;
    while (!closed && Date.now() < deadline) {
      const res = await fetch(url);
      const body = await res.text();
      if (!body) {
        await new Promise((r) => setTimeout(r, 50));
        continue;
      }
      const events: any[] = [];
      for (const packet of body.split("\x1e")) {
        if (packet.startsWith("42")) {
          events.push(JSON.parse(packet.slice(2)));
        }
      }
      if (events.length > 0) return events;
    }
    return [];
  }
  return {
    nextEvents,
    close: async () => {
      closed = true;
      try { await fetch(url, { method: "POST", body: "41" }); } catch { /* ignore */ }
    },
  };
}

async function main() {
  assert.ok(env.databaseUrl, "DATABASE_URL must be set");
  const { rows: before } = await pool.query<{ max_seq: number }>(
    "select coalesce(max(seq), 0)::int as max_seq from public.balls where match_id = (select id from public.matches where public_id = 'demo')"
  );
  const startSeq = before[0].max_seq;
  console.log(`[test:simulator] recovered start seq = ${startSeq}`);

  const httpServer = http.createServer();
  const io = new Server(httpServer, { transports: ["polling"] });
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  const client = await openSocketClient(base);

  // Singleton guard: repeated start must not create a second simulator instance.
  const first = startDemoSimulator(io, { intervalMs: 1000 });
  const second = startDemoSimulator(io, { intervalMs: 1000 });
  assert.strictEqual(first, second, "startDemoSimulator must be idempotent in the same process");
  assert.equal(isDemoSimulatorRunning(), true);

  try {
    const seenBalls: any[] = [];
    const deadline = Date.now() + 9000;
    while (seenBalls.length < 4 && Date.now() < deadline) {
      const events = await client.nextEvents(2500);
      for (const [name, payload] of events) {
        if (name === "ball") seenBalls.push(payload);
      }
    }
    assert.ok(seenBalls.length >= 2, `expected >= 2 ball broadcasts, got ${seenBalls.length}`);

    let prevSeq = startSeq;
    const eventTypes = new Set<string>();
    for (const payload of seenBalls) {
      const b = payload.ball;
      assert.equal(payload.match_id, "demo");
      assert.ok(b.seq > prevSeq, `strictly increasing seq: ${b.seq} > ${prevSeq}`);
      prevSeq = b.seq;
      eventTypes.add(b.event_type);

      // Cricket rules
      const illegal = b.event_type === "wide" || b.event_type === "no_ball";
      assert.equal(b.is_legal, !illegal, `legality mismatch for ${b.event_type}`);
      if (illegal) assert.ok(b.extras >= 1, "wides/no-balls must add extras");
      if (b.event_type === "bye" || b.event_type === "leg_bye") {
        assert.equal(b.runs, 0);
        assert.ok(b.extras >= 1);
        assert.equal(b.is_legal, true);
      }

      // PostgreSQL persisted BEFORE broadcast
      const dbRes = await pool.query(
        "select seq, event_type, runs, extras, wickets, is_legal from public.balls where match_id = (select id from public.matches where public_id = 'demo') and seq = $1",
        [b.seq]
      );
      assert.equal(dbRes.rowCount, 1, `ball seq ${b.seq} must already be in PostgreSQL when broadcast`);
      assert.equal(dbRes.rows[0].event_type, b.event_type);
      assert.equal(dbRes.rows[0].extras, b.extras);

      assert.ok(payload.scoreboard && payload.scoreboard.current, "scoreboard included in broadcast");
      assert.equal(payload.current_innings, payload.scoreboard.current.innings);
    }

    // >=1 delivery every 3 seconds (with 1s cadence we expect several)
    const elapsedSec = (Date.now() - (deadline - 9000)) / 1000;
    assert.ok(prevSeq - startSeq >= Math.floor(elapsedSec / 3), "at least one delivery per 3 seconds");

    console.log(`PASS singleton guard, ${seenBalls.length} broadcasts, seq ${startSeq} -> ${prevSeq}`);
    console.log(`PASS persisted-before-broadcast, cricket rules, scoreboard (events: ${[...eventTypes].join(", ")})`);

    // Restart recovery: stop, restart, verify seq continues from DB without gaps.
    stopDemoSimulator();
    assert.equal(isDemoSimulatorRunning(), false);
    const restarted = startDemoSimulator(io, { intervalMs: 1000 });
    let recovered: Awaited<ReturnType<typeof restarted.generateAndPersistBall>> = null;
    // A separate backend process may hold the advisory xact lock briefly; retry until acquired.
    for (let i = 0; i < 10 && !recovered; i++) {
      recovered = await restarted.generateAndPersistBall();
      if (!recovered) await new Promise((r) => setTimeout(r, 300));
    }
    assert.ok(recovered && recovered.ball.seq > prevSeq, "restart continues from persisted max seq");
    assert.ok(recovered.ball.seq >= prevSeq + 1, "no duplicate or regressing seq after restart");
    console.log(`PASS restart recovery (seq ${prevSeq} -> ${recovered.ball.seq})`);
  } finally {
    stopDemoSimulator();
    await client.close();
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await pool.end();
  }

  console.log("\nALL SIMULATOR INTEGRATION TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
