import { Router, type Request, type Response } from "express";
import type { Server as SocketIOServer } from "socket.io";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";
import {
  groupDbAggregatesByMatch,
  serializeMatch,
  type DbAggregateRow,
  type MatchRow,
} from "../lib/match-scoreboard";
import { buildScoreboard, type InningsAggregate } from "../lib/scoreboard";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  DEMO_PUBLIC_ID,
  isDemoSimulatorRunning,
  restartDemoSimulator,
  startDemoSimulator,
  stopDemoSimulator,
} from "../services/simulator";

export const matchesRouter = Router();

interface BallRow {
  id: string;
  match_id: string;
  seq: number;
  innings: number;
  over_number: number;
  ball_number: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number;
  is_legal: boolean;
  event_type: string;
  created_at: Date | string;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function parseNonNegativeInt(
  value: unknown,
  name: string,
  max: number
): { value: number } | { error: string } {
  if (value === undefined) return { value: 0 };
  if (typeof value !== "string" || !/^\d{1,12}$/.test(value)) {
    return { error: `Invalid '${name}' parameter: must be a non-negative integer` };
  }
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num > max) {
    return { error: `Invalid '${name}' parameter: must be <= ${max}` };
  }
  return { value: num };
}

function parsePositiveInt(
  value: unknown,
  name: string,
  max: number,
  defaultValue: number
): { value: number } | { error: string } {
  if (value === undefined) return { value: defaultValue };
  const result = parseNonNegativeInt(value, name, max);
  if ("error" in result) return result;
  if (result.value < 1) {
    return { error: `Invalid '${name}' parameter: must be at least 1` };
  }
  return result;
}

/**
 * GET /api/matches
 * Optional pagination: ?limit=50&offset=0
 */
matchesRouter.get("/matches", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const limitResult = parsePositiveInt(req.query.limit, "limit", 100, 50);
    if ("error" in limitResult) {
      res.status(400).json({ error: limitResult.error });
      return;
    }
    const offsetResult = parseNonNegativeInt(req.query.offset, "offset", 10000);
    if ("error" in offsetResult) {
      res.status(400).json({ error: offsetResult.error });
      return;
    }
    const limit = limitResult.value;
    const offset = offsetResult.value;

    const matchesResult = await pool.query<MatchRow>(
      `select id, public_id, team1, team2, status, current_innings, created_at
       from public.matches
       order by created_at desc, id asc
       limit $1 offset $2`,
      [limit, offset]
    );

    const matchIds = matchesResult.rows.map((m) => m.id);
    let aggMap = new Map<string, Map<number, InningsAggregate>>();
    if (matchIds.length > 0) {
      const aggResult = await pool.query<DbAggregateRow>(
        `select match_id, innings,
                sum(runs + extras)::int as runs,
                sum(runs)::int as runs_batted,
                sum(extras)::int as extras,
                sum(wickets)::int as wickets,
                count(*) filter (where is_legal)::int as legal_balls
         from public.balls
         where match_id = any($1::uuid[])
         group by match_id, innings
         order by match_id, innings`,
        [matchIds]
      );
      aggMap = groupDbAggregatesByMatch(aggResult.rows);
    }

    const matches = matchesResult.rows.map((m) =>
      serializeMatch(m, buildScoreboard(m, aggMap.get(m.id) ?? new Map()))
    );

    if (req.query.limit !== undefined || req.query.offset !== undefined) {
      res.status(200).json({
        matches,
        pagination: { limit, offset },
      });
      return;
    }

    res.status(200).json({ matches });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[matches] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[matches] list error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/matches/:id/balls?since=<seq>&limit=<n>&offset=<n>
 * Returns balls with seq > since, in ascending sequence order.
 * Contract: { "balls": [...] } (pagination metadata added only when requested).
 */
matchesRouter.get("/matches/:id/balls", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const rawId = req.params.id;
    const matchIdParam = Array.isArray(rawId) ? rawId[0] : rawId;
    if (typeof matchIdParam !== "string" || !ID_PATTERN.test(matchIdParam)) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    // public.balls.seq is PostgreSQL integer (max 2147483647).
    const sinceResult = parseNonNegativeInt(req.query.since, "since", 2147483647);
    if ("error" in sinceResult) {
      res.status(400).json({ error: sinceResult.error });
      return;
    }

    const limitResult = parsePositiveInt(req.query.limit, "limit", 200, 100);
    if ("error" in limitResult) {
      res.status(400).json({ error: limitResult.error });
      return;
    }
    const offsetResult = parseNonNegativeInt(req.query.offset, "offset", 10000);
    if ("error" in offsetResult) {
      res.status(400).json({ error: offsetResult.error });
      return;
    }

    const limit = limitResult.value;
    const offset = offsetResult.value;

    const matchResult = await pool.query<MatchRow>(
      `select id, public_id, team1, team2, status, current_innings, created_at
       from public.matches
       where public_id = $1 or id::text = $1
       limit 1`,
      [matchIdParam]
    );
    const match = matchResult.rows[0];
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    // Fetch limit + 1 to detect whether more balls exist without an extra count query.
    const ballsResult = await pool.query<BallRow>(
      `select id, match_id, seq, innings, over_number, ball_number,
              batsman, bowler, runs, extras, wickets, is_legal, event_type, created_at
       from public.balls
       where match_id = $1 and seq > $2
       order by seq asc
       limit $3 offset $4`,
      [match.id, sinceResult.value, limit + 1, offset]
    );

    const hasMore = ballsResult.rows.length > limit;
    const balls = ballsResult.rows.slice(0, limit);

    if (
      req.query.limit !== undefined ||
      req.query.offset !== undefined
    ) {
      res.status(200).json({
        balls,
        pagination: { limit, offset, has_more: hasMore },
      });
      return;
    }

    res.status(200).json({ balls });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[matches] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[matches] balls error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/matches/:id/commentary?since=<seq>&limit=<n>
 * Returns persisted one-line commentary in ball sequence order.
 */
matchesRouter.get("/matches/:id/commentary", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const rawId = req.params.id;
    const matchIdParam = Array.isArray(rawId) ? rawId[0] : rawId;
    if (typeof matchIdParam !== "string" || !ID_PATTERN.test(matchIdParam)) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    const sinceResult = parseNonNegativeInt(req.query.since, "since", 2147483647);
    if ("error" in sinceResult) {
      res.status(400).json({ error: sinceResult.error });
      return;
    }
    const limitResult = parsePositiveInt(req.query.limit, "limit", 200, 100);
    if ("error" in limitResult) {
      res.status(400).json({ error: limitResult.error });
      return;
    }

    const matchResult = await pool.query<MatchRow>(
      `select id, public_id, team1, team2, status, current_innings, created_at
       from public.matches
       where public_id = $1 or id::text = $1
       limit 1`,
      [matchIdParam]
    );
    const match = matchResult.rows[0];
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const rows = await pool.query<{
      ball_id: string;
      seq: number;
      text: string;
      source: string;
      attempts: number;
      created_at: Date | string;
    }>(
      `with recent as (
         select c.ball_id, b.seq, c.text, c.source, c.attempts, c.created_at
         from public.ball_commentary c
         join public.balls b on b.id = c.ball_id
         where b.match_id = $1 and ($2 = 0 or b.seq > $2)
         order by b.seq desc
         limit $3
       )
       select * from recent order by seq asc`,
      [match.id, sinceResult.value, limitResult.value]
    );

    res.status(200).json({ commentary: rows.rows });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[matches] commentary DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[matches] commentary error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


const SIMULATOR_ACTIONS = new Set(["start", "stop", "status"]);

/**
 * POST /api/matches/:id/simulate
 * Admin-only simulator control for the demo match. Idempotent: never starts a second instance.
 */
matchesRouter.post(
  "/matches/:id/simulate",
  requireAuth,
  requireRole("admin"),
  async (req: Request, res: Response) => {
    try {
      if (!env.databaseUrl) {
        res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
        return;
      }

      const rawId = req.params.id;
      const matchIdParam = Array.isArray(rawId) ? rawId[0] : rawId;
      if (typeof matchIdParam !== "string" || !ID_PATTERN.test(matchIdParam)) {
        res.status(400).json({ error: "Invalid match ID" });
        return;
      }

      const actionRaw = (req.body as { action?: unknown } | undefined)?.action;
      const action = actionRaw === undefined ? "start" : actionRaw;
      if (typeof action !== "string" || !SIMULATOR_ACTIONS.has(action)) {
        res.status(400).json({ error: "Invalid action. Use start, stop, or status." });
        return;
      }

      const matchResult = await pool.query<MatchRow>(
        `select id, public_id, team1, team2, status, current_innings, created_at
         from public.matches
         where public_id = $1 or id::text = $1
         limit 1`,
        [matchIdParam]
      );
      const match = matchResult.rows[0];
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      if (match.public_id !== DEMO_PUBLIC_ID) {
        res.status(400).json({
          error: "Simulator control is only supported for the demo match",
          match_id: match.public_id,
        });
        return;
      }

      const io = req.app.get("io") as SocketIOServer | undefined;
      const before = isDemoSimulatorRunning();

      if (action === "start") {
        if (!before) {
          // Prefer restarting with original hooks (ws publish + commentary worker).
          const restarted = restartDemoSimulator();
          if (!restarted) {
            if (!io) {
              res.status(503).json({ error: "Realtime server is not ready" });
              return;
            }
            startDemoSimulator(io, { intervalMs: env.simulatorIntervalMs });
          }
        }
      } else if (action === "stop") {
        stopDemoSimulator();
      }

      const running = isDemoSimulatorRunning();
      res.status(200).json({
        ok: true,
        match_id: match.public_id,
        action,
        running,
        changed: before !== running,
      });
    } catch (err) {
      if (isDbUnavailableError(err)) {
        console.error("[matches] simulate DB unavailable:", err);
        res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
        return;
      }
      console.error("[matches] simulate error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);


