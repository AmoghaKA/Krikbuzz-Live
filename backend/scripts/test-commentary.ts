/**
 * AI commentary pipeline test.
 * Covers ball-only fallback text, output sanitization, retry limits,
 * non-blocking enqueue, graceful Gemini failure, DB persistence, and
 * GET /api/matches/:id/commentary.
 *
 * Run: npm run test:commentary
 */
import assert from "assert/strict";
import http from "http";
import { createApp } from "../src/app";
import { pool } from "../src/db/pool";
import {
  generateFallbackCommentary,
  generateGeminiCommentary,
  sanitizeCommentaryLine,
  type CommentaryBallInput,
} from "../src/lib/commentary-generator";
import {
  BallCommentaryWorker,
  persistBallCommentary,
  type CommentaryBallRecord,
  type PersistedCommentary,
} from "../src/services/ball-commentary";

const sampleBall: CommentaryBallInput = {
  batsman: "Virat Kohli",
  bowler: "Jasprit Bumrah",
  runs: 4,
  extras: 0,
  wickets: 0,
  is_legal: true,
  event_type: "boundary",
  over_number: 3,
  ball_number: 2,
};

const sampleRecord: CommentaryBallRecord = {
  ...sampleBall,
  id: "00000000-0000-4000-8000-000000000001",
  seq: 1,
};

const STAT_PATTERN = /\b(?:score|total|run rate|partnership|century|half-century|fifty|career|record)\b/i;

function assertOneLineBallOnly(text: string, ball: CommentaryBallInput) {
  assert.ok(text.length > 0, "commentary must not be empty");
  assert.ok(text.length <= 200, "commentary must be short");
  assert.equal(text.includes("\n"), false, "commentary must be one line");
  assert.equal(text.includes("\r"), false, "commentary must be one line");
  assert.equal(/\d/.test(text), false, "commentary must not contain digits");
  assert.equal(STAT_PATTERN.test(text), false, "commentary must not invent match statistics");
  // Must reference the supplied players rather than inventing others.
  const surnames = [ball.batsman, ball.bowler].map((n) => n.trim().split(/\s+/).slice(-1)[0]);
  assert.ok(surnames.some((name) => text.includes(name)), "commentary must reference supplied players");
}

async function main() {
  // 1. Deterministic fallback is ball-only, one line, and handles every event type.
  const events = ["dot", "run", "boundary", "six", "wicket", "wide", "no_ball", "bye", "leg_bye"];
  for (const event_type of events) {
    const ball: CommentaryBallInput = {
      ...sampleBall,
      event_type,
      runs: event_type === "six" ? 6 : event_type === "boundary" ? 4 : event_type === "run" ? 1 : 0,
      extras: ["wide", "no_ball", "bye", "leg_bye"].includes(event_type) ? 1 : 0,
      wickets: event_type === "wicket" ? 1 : 0,
      is_legal: !["wide", "no_ball"].includes(event_type),
    };
    assertOneLineBallOnly(generateFallbackCommentary(ball), ball);
  }
  console.log("PASS fallback commentary is one-line and uses only supplied ball data");

  // 2. Sanitizer rejects invented stats/digits and normalizes output to one line.
  assert.equal(sanitizeCommentaryLine('  "Kohli finds the gap! A beautifully timed boundary."  '),
    "Kohli finds the gap! A beautifully timed boundary.");
  assert.equal(sanitizeCommentaryLine("```text\nKohli finds the gap.\n```"), "Kohli finds the gap.");
  assert.equal(sanitizeCommentaryLine("First line\nSecond line"), "First line Second line");
  assert.equal(sanitizeCommentaryLine("Kohli hits 4 runs"), null, "digits are rejected");
  assert.equal(sanitizeCommentaryLine("Kohli reaches his century"), null, "invented stats are rejected");
  assert.equal(sanitizeCommentaryLine("   "), null);
  assert.equal(sanitizeCommentaryLine("x".repeat(201)), null);
  console.log("PASS sanitizer enforces one line, no digits, no invented statistics");

  // 3. Placeholder/unconfigured Gemini key fails gracefully without throwing.
  const placeholderResult = await generateGeminiCommentary(sampleBall);
  assert.equal(placeholderResult, null, "unconfigured Gemini key must return null gracefully");
  console.log("PASS unconfigured Gemini key degrades gracefully");

  // 4. Retry limit + deterministic fallback after persistent failure.
  const failedEntries: PersistedCommentary[] = [];
  const workerWithCollector = new BallCommentaryWorker({
    generate: async () => { throw new Error("Gemini 503"); },
    persist: async (entry) => { failedEntries.push(entry); },
    maxAttempts: 3,
    retryDelaysMs: [0, 0],
  });
  workerWithCollector.enqueue(sampleRecord, "demo");
  await workerWithCollector.waitForIdle();
  assert.equal(failedEntries.length, 1);
  assert.equal(failedEntries[0].source, "fallback");
  assert.equal(failedEntries[0].attempts, 3, "must stop after maxAttempts");
  assert.equal(failedEntries[0].text, generateFallbackCommentary(sampleRecord));
  console.log("PASS persistent Gemini failure falls back after bounded retries");

  // 5. Transient failure succeeds on retry with gemini source.
  let calls = 0;
  const retryEntries: PersistedCommentary[] = [];
  const retryWorker = new BallCommentaryWorker({
    generate: async () => {
      calls++;
      if (calls < 2) throw new Error("temporary outage");
      return "Kohli finds the gap! A beautifully timed boundary.";
    },
    persist: async (entry) => { retryEntries.push(entry); },
    maxAttempts: 3,
    retryDelaysMs: [0, 0],
  });
  retryWorker.enqueue(sampleRecord, "demo");
  await retryWorker.waitForIdle();
  assert.equal(calls, 2);
  assert.equal(retryEntries[0].source, "gemini");
  assert.equal(retryEntries[0].attempts, 2);
  console.log("PASS transient Gemini failure recovers on retry");

  // 6. enqueue() is non-blocking even when generation hangs.
  let release!: () => void;
  const gate = new Promise<string>((resolve) => { release = () => resolve("Kohli works it away for a single."); });
  const gateEntries: PersistedCommentary[] = [];
  const slowWorker = new BallCommentaryWorker({
    generate: () => gate,
    persist: async (entry) => { gateEntries.push(entry); },
    maxAttempts: 1,
  });
  const start = performance.now();
  slowWorker.enqueue(sampleRecord, "demo");
  const enqueueMs = performance.now() - start;
  assert.ok(enqueueMs < 50, `enqueue must not block on Gemini (took ${enqueueMs.toFixed(1)}ms)`);
  assert.equal(slowWorker.stats.active, 1);
  release();
  await slowWorker.waitForIdle();
  assert.equal(gateEntries.length, 1);
  console.log(`PASS enqueue is non-blocking (${enqueueMs.toFixed(1)}ms)`);

  // 7. Real DB persistence + GET /api/matches/:id/commentary.
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be set");
  const ballRes = await pool.query<CommentaryBallRecord>(
    `select id, seq, batsman, bowler, runs, extras, wickets, is_legal, event_type,
            over_number, ball_number
     from public.balls
     order by seq desc limit 1`
  );
  assert.equal(ballRes.rowCount, 1, "demo match needs at least one ball");
  const realBall = ballRes.rows[0];
  const line = generateFallbackCommentary(realBall);
  const dbWorker = new BallCommentaryWorker({
    generate: async () => line,
    persist: persistBallCommentary,
    maxAttempts: 1,
  });
  dbWorker.enqueue(realBall, "demo");
  await dbWorker.waitForIdle();

  const httpServer = http.createServer(createApp());
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/matches/demo/commentary?limit=10`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { commentary: PersistedCommentary[] };
    assert.ok(body.commentary.length > 0);
    assert.equal(
      body.commentary[body.commentary.length - 1].seq,
      Math.max(...body.commentary.map((c) => c.seq)),
      "default query must return the latest lines in ascending order"
    );
    const found = body.commentary.find((c) => c.ball_id === realBall.id);
    assert.ok(found, "persisted commentary must be returned by GET endpoint");
    assert.equal(found.text, line);
    assert.equal(found.source, "gemini");
    assert.equal(found.attempts, 1);
    assert.equal(found.seq, realBall.seq);
    assert.equal(found.text.includes("\n"), false);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
  console.log("PASS DB persistence and GET /api/matches/:id/commentary");

  await pool.end();
  console.log("\nALL COMMENTARY TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
