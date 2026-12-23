/**
 * Integration tests for match management & ball retrieval APIs.
 * Requires DATABASE_URL and the demo match seeded by supabase/migrations/0003_demo_match.sql.
 * Run: npm run test:matches
 */
import http from "http";
import assert from "assert/strict";

async function main() {
  const { createApp } = await import("../src/app");
  const { env } = await import("../src/config/env");

  assert.ok(env.databaseUrl, "DATABASE_URL must be set to run integration tests");

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  const get = async (path: string) => {
    const res = await fetch(`${base}${path}`, { method: "GET" });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      // ignore non-JSON responses
    }
    return { status: res.status, data };
  };

  // 1) GET /api/matches
  const list = await get("/api/matches");
  console.log("LIST", list.status, JSON.stringify(list.data).slice(0, 220));
  assert.equal(list.status, 200);
  assert.ok(Array.isArray(list.data.matches));
  const demo = list.data.matches.find((m: any) => m.id === "demo");
  assert.ok(demo, "demo match must be returned with id 'demo'");
  assert.equal(demo.team1, "India");
  assert.equal(demo.team2, "Australia");
  assert.equal(demo.status, "live");
  assert.ok(Number.isInteger(demo.current_innings) && demo.current_innings >= 1, "current_innings valid");
  assert.ok(demo.db_id, "UUID db_id present");
  assert.ok(demo.scoreboard, "scoreboard present");
  assert.ok(demo.scoreboard.innings.length >= 1, "innings scoreboard present");
  assert.equal(demo.scoreboard.current.innings, demo.current_innings, "active innings matches scoreboard");
  assert.ok(demo.scoreboard.innings[0].runs > 0);
  console.log("PASS GET /api/matches (demo match + scoreboard)");

  // 2) GET /api/matches/demo/balls
  const allBalls = await get("/api/matches/demo/balls");
  assert.equal(allBalls.status, 200);
  assert.ok(Array.isArray(allBalls.data.balls));
  assert.ok(allBalls.data.balls.length >= 42);
  const seqs = allBalls.data.balls.map((b: any) => b.seq);
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b), "balls ascending by seq");
  assert.equal(new Set(seqs).size, seqs.length, "unique seq numbers");
  assert.equal(seqs[0], 1, "starts at seq 1");
  const latestSeq = seqs[seqs.length - 1];
  console.log(`PASS GET /api/matches/demo/balls (${seqs.length} balls, unique ascending seq)`);

  // 3) ?since=<seq>
  const since = await get("/api/matches/demo/balls?since=38");
  assert.equal(since.status, 200);
  const sinceSeqs = since.data.balls.map((b: any) => b.seq);
  assert.ok(sinceSeqs.length > 0 && sinceSeqs.every((s: number) => s > 38), "only seq > 38");
  assert.deepEqual(sinceSeqs, [...sinceSeqs].sort((a, b) => a - b), "ascending order");
  console.log(`PASS ?since=38 returns only seq > 38 in ascending order (${sinceSeqs.length} balls)`);

  // 4) Pagination without breaking { balls } contract
  const page = await get("/api/matches/demo/balls?since=0&limit=5&offset=5");
  assert.equal(page.status, 200);
  assert.deepEqual(page.data.balls.map((b: any) => b.seq), [6, 7, 8, 9, 10]);
  assert.equal(page.data.pagination.has_more, true);
  const lastPage = await get(`/api/matches/demo/balls?since=${latestSeq}&limit=5`);
  assert.equal(lastPage.status, 200);
  assert.ok(lastPage.data.balls.every((b: any) => b.seq > latestSeq), "only new simulator balls after snapshot");
  const emptyPage = await get("/api/matches/demo/balls?since=2147483647&limit=5");
  assert.equal(emptyPage.status, 200);
  assert.equal(emptyPage.data.balls.length, 0);
  assert.equal(emptyPage.data.pagination.has_more, false);
  const matchPage = await get("/api/matches?limit=1&offset=0");
  assert.equal(matchPage.status, 200);
  assert.equal(matchPage.data.matches.length, 1);
  assert.equal(matchPage.data.pagination.limit, 1);
  console.log("PASS pagination (limit/offset, has_more, contract preserved)");

  // 5) UUID lookup also works
  const byUuid = await get(`/api/matches/${demo.db_id}/balls?since=${latestSeq}`);
  assert.equal(byUuid.status, 200);
  assert.ok(byUuid.data.balls.every((b: any) => b.seq > latestSeq));
  console.log("PASS lookup by UUID also works");

  // 6) Validation errors
  const badSince = await get("/api/matches/demo/balls?since=-1");
  assert.equal(badSince.status, 400);
  const badSince2 = await get("/api/matches/demo/balls?since=abc");
  assert.equal(badSince2.status, 400);
  const badLimit = await get("/api/matches/demo/balls?limit=0");
  assert.equal(badLimit.status, 400);
  const badId = await get("/api/matches/bad%20id/balls");
  assert.equal(badId.status, 400);
  console.log("PASS query & ID validation (400)");

  // 7) Missing match
  const missing = await get("/api/matches/does-not-exist/balls");
  assert.equal(missing.status, 404);
  assert.equal(missing.data.error, "Match not found");
  console.log("PASS missing match (404)");

  server.close();
  console.log("\nALL MATCH API TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
