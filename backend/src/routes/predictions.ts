import { Router, type Request, type Response } from "express";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  bucketForRuns,
  isPredictionBucket,
  scorePendingPredictionsForMatch,
  type LeaderboardEntry,
  type Prediction,
} from "../lib/predictions";

export const predictionsRouter = Router();

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_INNINGS = 32767;
const MAX_OVER = 500;

interface MatchRow {
  id: string;
  public_id: string;
  status: string;
  current_innings: number;
}

function parseId(raw: string | string[] | undefined): string | null {
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return null;
  return id;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePositiveIntField(value: unknown, name: string, max: number): { value: number } | { error: string } {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
    return { error: `Invalid '${name}': must be an integer between 0 and ${max}` };
  }
  return { value };
}

async function resolveMatch(matchIdParam: string): Promise<MatchRow | null> {
  const result = await pool.query<MatchRow>(
    `select id, public_id, status, current_innings
     from public.matches
     where public_id = $1 or id::text = $1
     limit 1`,
    [matchIdParam]
  );
  return result.rows[0] ?? null;
}

/**
 * POST /api/matches/:id/predictions
 * Authenticated fan predicts total runs in the next over.
 * Body: { "innings": 1, "over": 5, "bucket": "6-10" }
 */
predictionsRouter.post(
  "/matches/:id/predictions",
  requireAuth,
  requireRole("fan"),
  async (req: Request, res: Response) => {
    try {
      if (!env.databaseUrl) {
        res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
        return;
      }

      const matchIdParam = parseId(req.params.id);
      if (!matchIdParam) {
        res.status(400).json({ error: "Invalid match ID" });
        return;
      }

      if (!isPlainObject(req.body)) {
        res.status(400).json({ error: "Request body must be a JSON object" });
        return;
      }

      const inningsResult = parsePositiveIntField(req.body.innings, "innings", MAX_INNINGS);
      if ("error" in inningsResult) {
        res.status(400).json({ error: inningsResult.error });
        return;
      }
      if (inningsResult.value < 1) {
        res.status(400).json({ error: "Invalid 'innings': must be at least 1" });
        return;
      }

      const overResult = parsePositiveIntField(req.body.over, "over", MAX_OVER);
      if ("error" in overResult) {
        res.status(400).json({ error: overResult.error });
        return;
      }

      const bucket = req.body.bucket;
      if (!isPredictionBucket(bucket)) {
        res.status(400).json({ error: "Invalid 'bucket': must be one of '0-5', '6-10', '11+'" });
        return;
      }

      const userId = req.user!.sub;
      const innings = inningsResult.value;
      const over = overResult.value;

      const client = await pool.connect();
      try {
        await client.query("BEGIN");

        const matchRes = await client.query<MatchRow>(
          `select id, public_id, status, current_innings
           from public.matches
           where public_id = $1 or id::text = $1
           limit 1
           for share`,
          [matchIdParam]
        );
        const match = matchRes.rows[0];
        if (!match) {
          await client.query("ROLLBACK");
          res.status(404).json({ error: "Match not found" });
          return;
        }

        if (match.status === "completed" || match.status === "abandoned") {
          await client.query("ROLLBACK");
          res.status(409).json({ error: "Predictions are closed for this match" });
          return;
        }

        if (innings > match.current_innings + 1) {
          await client.query("ROLLBACK");
          res.status(400).json({ error: "Invalid innings for this match" });
          return;
        }

        // Over has started (or already played) if any ball exists for this innings/over.
        const startedRes = await client.query<{ started: boolean }>(
          `select exists(
             select 1 from public.balls
             where match_id = $1 and innings = $2 and over_number = $3
             limit 1
           ) as started`,
          [match.id, innings, over]
        );
        if (startedRes.rows[0]?.started) {
          await client.query("ROLLBACK");
          res.status(409).json({ error: "Prediction window closed: the target over has already started" });
          return;
        }

        // If the innings is already behind the current innings, the over cannot be predicted.
        if (innings < match.current_innings) {
          await client.query("ROLLBACK");
          res.status(409).json({ error: "Prediction window closed: the innings has already progressed" });
          return;
        }

        const insertRes = await client.query<Prediction>(
          `insert into public.predictions (match_id, user_id, innings, over, bucket, status, points)
           values ($1, $2, $3, $4, $5, 'pending', 0)
           returning id, match_id, user_id, innings, over, bucket, points, status, actual_runs, scored_at, created_at`,
          [match.id, userId, innings, over, bucket]
        );

        await client.query("COMMIT");
        res.status(201).json({ prediction: insertRes.rows[0] });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        if (typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505") {
          res.status(409).json({ error: "You have already predicted this innings and over" });
          return;
        }
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      if (isDbUnavailableError(err)) {
        console.error("[predictions] DB unavailable:", err);
        res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
        return;
      }
      console.error("[predictions] create error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

/**
 * GET /api/matches/:id/predictions
 * Authenticated fan's prediction history + status for this match.
 */
predictionsRouter.get(
  "/matches/:id/predictions",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      if (!env.databaseUrl) {
        res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
        return;
      }

      const matchIdParam = parseId(req.params.id);
      if (!matchIdParam) {
        res.status(400).json({ error: "Invalid match ID" });
        return;
      }

      const match = await resolveMatch(matchIdParam);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      // Score any finished overs before returning status/history.
      await scorePendingPredictionsForMatch(pool, match.id);

      const result = await pool.query<Prediction & { actual_bucket: string | null }>(
        `select id, match_id, user_id, innings, over, bucket, points, status, actual_runs, scored_at, created_at,
                case
                  when actual_runs is null then null
                  when actual_runs <= 5 then '0-5'
                  when actual_runs <= 10 then '6-10'
                  else '11+'
                end as actual_bucket
         from public.predictions
         where match_id = $1 and user_id = $2
         order by innings asc, over asc, created_at asc`,
        [match.id, req.user!.sub]
      );

      const predictions = result.rows;
      const scored = predictions.filter((p) => p.status === "scored");
      const summary = {
        total_predictions: predictions.length,
        scored_predictions: scored.length,
        pending_predictions: predictions.length - scored.length,
        total_points: scored.reduce((sum, p) => sum + p.points, 0),
        correct_predictions: scored.filter((p) => p.actual_bucket === p.bucket).length,
      };

      res.status(200).json({ predictions, summary });
    } catch (err) {
      if (isDbUnavailableError(err)) {
        console.error("[predictions] DB unavailable:", err);
        res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
        return;
      }
      console.error("[predictions] history error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

/**
 * GET /api/matches/:id/leaderboard
 * Users ranked by total prediction points for the match.
 * Ties: same rank for equal points, ordered by correct predictions then earlier last_scored_at.
 */
predictionsRouter.get("/matches/:id/leaderboard", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const matchIdParam = parseId(req.params.id);
    if (!matchIdParam) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    const match = await resolveMatch(matchIdParam);
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    // Score finished overs so the leaderboard is live/accurate.
    await scorePendingPredictionsForMatch(pool, match.id);

    const result = await pool.query<Omit<LeaderboardEntry, "rank">>(
      `select
         p.user_id,
         u.name,
         coalesce(sum(p.points), 0)::int as total_points,
         coalesce(count(*) filter (
           where p.status = 'scored' and p.bucket = case
             when p.actual_runs <= 5 then '0-5'
             when p.actual_runs <= 10 then '6-10'
             else '11+'
           end
         ), 0)::int as correct_predictions,
         count(*)::int as total_predictions
       from public.predictions p
       join public.users u on u.id = p.user_id
       where p.match_id = $1
       group by p.user_id, u.name
       order by
         total_points desc,
         correct_predictions desc,
         total_predictions desc,
         max(p.scored_at) asc nulls last,
         u.name asc`,
      [match.id]
    );

    // Dense/competition-style rank handling for ties (same points => same rank).
    let lastPoints: number | null = null;
    let lastCorrect: number | null = null;
    let rank = 0;
    let position = 0;
    const leaderboard: LeaderboardEntry[] = result.rows.map((row) => {
      position += 1;
      if (row.total_points !== lastPoints || row.correct_predictions !== lastCorrect) {
        rank = position;
        lastPoints = row.total_points;
        lastCorrect = row.correct_predictions;
      }
      return { rank, ...row };
    });

    res.status(200).json({
      match_id: match.public_id,
      leaderboard,
    });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[predictions] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[predictions] leaderboard error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});
