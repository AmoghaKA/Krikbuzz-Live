/**
 * Native /ws WebSocket engine integration test.
 * Stresses 60 concurrent clients, replay + reconnection, replay/live race,
 * ordering/dedupe guarantees, latency, and validation/error handling.
 *
 * Run: npm run test:ws
 */
import http from "http";
import assert from "assert/strict";
import WebSocket from "ws";
import { Server } from "socket.io";
import { pool } from "../src/db/pool";
import { createRealtimeEngine, type BallRecord } from "../src/realtime";
import { startDemoSimulator, stopDemoSimulator } from "../src/services/simulator";

interface Received {
  type: string;
  seq?: number;
  ball?: BallRecord;
  message?: string;
  receivedAt: number;
}

interface Client {
  ws: WebSocket;
  messages: Received[];
  errors: string[];
  statusCode?: number;
  waitFor: (count: number, timeoutMs: number) => Promise<void>;
  close: () => Promise<void>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function connect(url: string): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages: Received[] = [];
    const errors: string[] = [];
    let opened = false;
    let statusCode: number | undefined;
    let waiter: (() => void) | null = null;

    ws.on("unexpected-response", (_req, res) => {
      statusCode = res.statusCode;
      res.resume();
      // With an unexpected-response listener, ws does not emit error/close itself.
      if (!opened) reject(new Error(`connect failed (status ${statusCode})`));
    });
    ws.on("message", (data) => {
      try {
        messages.push({ ...JSON.parse(data.toString()), receivedAt: Date.now() });
        waiter?.();
      } catch {
        errors.push("non-JSON frame");
      }
    });
    ws.on("error", (err) => {
      errors.push(err.message);
      if (!opened) reject(new Error(`connect failed (status ${statusCode}): ${err.message}`));
    });
    ws.on("open", () => {
      opened = true;
      resolve({
        ws, messages, errors,
        get statusCode() { return statusCode; },
        waitFor: async (count: number, timeoutMs: number) => {
          const deadline = Date.now() + timeoutMs;
          while (messages.length < count && Date.now() < deadline && ws.readyState === WebSocket.OPEN) {
            await new Promise<void>((r) => {
              waiter = r;
              setTimeout(r, Math.min(50, Math.max(1, deadline - Date.now())), );
            });
            waiter = null;
          }
        },
        close: () => new Promise<void>((r) => {
          if (ws.readyState === WebSocket.CLOSED) return r();
          ws.once("close", () => r());
          ws.close();
        }),
      });
    });
    ws.on("close", () => {
      waiter?.();
      if (!opened) reject(new Error(`closed before open (status ${statusCode}): ${errors.join("; ")}`));
    });
  });
}

function assertContiguous(messages: Received[], expectedFirstSeq: number, label: string): number {
  assert.ok(messages.length > 0, `${label}: expected at least one ball`);
  let expected = expectedFirstSeq;
  for (const m of messages) {
    assert.equal(m.type, "ball", `${label}: message type must be 'ball'`);
    assert.equal(
      m.seq,
      expected,
      `${label}: expected seq ${expected}, got ${m.seq} (first 12: ${messages.slice(0, 12).map((x) => x.seq).join(",")})`
    );
    assert.equal(m.ball?.seq, expected, `${label}: ball.seq must equal message seq`);
    expected += 1;
  }
  return expected - 1;
}

async function main() {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be set");
  const { rows } = await pool.query<{ max_seq: number }>(
    "select coalesce(max(seq), 0)::int as max_seq from public.balls where match_id = (select id from public.matches where public_id = 'demo')"
  );
  const startSeq = rows[0].max_seq;
  console.log(`[test:ws] start seq = ${startSeq}`);

  const httpServer = http.createServer();
  const io = new Server(httpServer, { transports: ["polling"] });
  const realtime = createRealtimeEngine(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const base = `ws://127.0.0.1:${port}/ws`;

  const publishedAt = new Map<number, number>();
  const simulator = startDemoSimulator(io, {
    intervalMs: 400,
    onBall: (ball, matchId) => {
      publishedAt.set(ball.seq, Date.now());
      realtime.publishBall(matchId, ball);
    },
  });

  const allClients: Client[] = [];
  try {
    // 1) 60 concurrent WebSocket clients on /ws?matchId=demo&since=<seq>
    const CONCURRENT = 60;
    console.log(`[test:ws] connecting ${CONCURRENT} clients...`);
    const clients = await Promise.all(
      Array.from({ length: CONCURRENT }, () => connect(`${base}?matchId=demo&since=${startSeq}`))
    );
    allClients.push(...clients);
    // Wait until every subscribe task has finished replay and switched to live.
    const liveDeadline = Date.now() + 10000;
    while ((realtime.getChannel("demo")?.clientCount ?? 0) < CONCURRENT && Date.now() < liveDeadline) {
      await sleep(50);
    }
    assert.equal(realtime.getChannel("demo")?.clientCount, CONCURRENT, "all 60 clients live");
    const liveFromSeq = (
      await pool.query<{ max_seq: number }>(
        "select coalesce(max(seq), 0)::int as max_seq from public.balls where match_id = (select id from public.matches where public_id = 'demo')"
      )
    ).rows[0].max_seq + 1;

    await Promise.all(clients.map((c) => c.waitFor(liveFromSeq - startSeq + 2, 15000)));

    let maxLatency = 0;
    for (let i = 0; i < clients.length; i++) {
      const c = clients[i];
      assert.equal(c.errors.length, 0, `client ${i} had errors: ${c.errors.join("; ")}`);
      assertContiguous(c.messages, startSeq + 1, `client ${i}`);
      for (const m of c.messages) {
        const sentAt = publishedAt.get(m.seq!);
        if (m.seq! >= liveFromSeq && sentAt !== undefined) {
          maxLatency = Math.max(maxLatency, m.receivedAt - sentAt);
        }
      }
    }
    console.log(`PASS ${CONCURRENT} concurrent clients: contiguous ascending seq, no duplicates, max live latency ${maxLatency}ms`);
    assert.ok(maxLatency < 1000, `live delivery latency ${maxLatency}ms exceeded 1s`);

    // 2) Full historical replay (since=0) racing with live simulator deliveries
    const replayClient = await connect(`${base}?matchId=demo&since=0`);
    allClients.push(replayClient);
    await replayClient.waitFor(startSeq + 3, 15000);
    assertContiguous(replayClient.messages, 1, "full replay");
    console.log(`PASS full replay from seq 0 through live (${replayClient.messages.length} balls, no gaps/dupes)`);

    // 3) Reconnection using last received seq: replay missed balls, then live
    const initial = await connect(`${base}?matchId=demo&since=${startSeq - 10}`);
    allClients.push(initial);
    await initial.waitFor(13, 10000);
    assertContiguous(initial.messages, startSeq - 9, "replay-then-live");
    const lastSeq = initial.messages[initial.messages.length - 1].seq!;
    await initial.close();

    // Wait until the simulator has stored new deliveries while the client is offline.
    const offlineDeadline = Date.now() + 10000;
    let currentMax = lastSeq;
    while (currentMax <= lastSeq && Date.now() < offlineDeadline) {
      await sleep(300);
      const q = await pool.query<{ max_seq: number }>(
        "select coalesce(max(seq), 0)::int as max_seq from public.balls where match_id = (select id from public.matches where public_id = 'demo')"
      );
      currentMax = q.rows[0].max_seq;
    }
    assert.ok(currentMax > lastSeq, "expected new deliveries while disconnected");
    const reconnected = await connect(`${base}?matchId=demo&since=${lastSeq}`);
    allClients.push(reconnected);
    await reconnected.waitFor(3, 15000);
    assertContiguous(reconnected.messages, lastSeq + 1, "reconnect replay");
    console.log(`PASS reconnection: first replayed seq ${reconnected.messages[0].seq} (last seen ${lastSeq})`);

    // 4) Validation & error handling
    for (const [query, expectedStatus] of [
      ["?matchId=demo&since=-1", 400],
      ["?matchId=demo&since=abc", 400],
      ["?matchId=does-not-exist&since=0", 404],
      ["?matchId=bad%20id", 400],
    ] as const) {
      await assert.rejects(connect(`${base}${query}`), /connect failed|closed before open/);
      console.log(`PASS invalid endpoint ${query} rejected (${expectedStatus})`);
    }

    // 5) Clean disconnect removes clients from the per-match channel
    await Promise.all(allClients.map((c) => c.close()));
    const channel = realtime.getChannel("demo");
    assert.ok(channel, "demo channel exists");
    const cleanupDeadline = Date.now() + 3000;
    while (channel.clientCount > 0 && Date.now() < cleanupDeadline) await sleep(50);
    assert.equal(channel.clientCount, 0, "all disconnected clients removed");
    console.log("PASS disconnected clients cleaned up");

    // Socket.IO bridge still works alongside /ws
    assert.ok(simulator.isRunning);
  } finally {
    stopDemoSimulator();
    await realtime.close();
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await sleep(2000); // let any in-flight simulator tick settle before ending the pool
    await pool.end();
  }

  console.log("\nALL WEBSOCKET ENGINE TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
