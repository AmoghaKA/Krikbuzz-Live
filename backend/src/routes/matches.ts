import { Router, type Request, type Response } from "express";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";

export const matchesRouter = Router();

interface MatchRow {
  id: string;
  public_id: string;
  team1: string;
  team2: string;
  status: string;
  current_innings: number;
  created_at: Date | string;
}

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

interface InningsAggregate {
  match_id: string;
  innings: number;
  runs: number;
  wickets: number;
  legal_balls: number;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function formatRunRate(runs: number, legalBalls: number): string {
  if (legalBalls === 0) return "0.00";
  return (runs / (legalBalls / 6)).toFixed(2);
}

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

function buildScoreboard(match: MatchRow, aggregates: InningsAggregate[]) {
  // Demo convention: innings 1 = team2 batting, innings 2 = team1 batting.
  const inningsList = aggregates.map((agg) => {
    const first = agg.innings === 1;
    return {
      innings: agg.innings,
      batting_team: first ? match.team2 : match.team1,
      bowling_team: first ? match.team1 : match.team2,
      runs: agg.runs,
      wickets: agg.wickets,
      overs: formatOvers(agg.legal_balls),
      legal_balls: agg.legal_balls,
      run_rate: formatRunRate(agg.runs, agg.legal_balls),
    };
  });

  const firstInnings = inningsList.find((i) => i.innings === 1);
  const current = inningsList.find((i) => i.innings === match.current_innings) ?? inningsList.at(-1) ?? null;

  return {
    innings: inningsList,
    current,
    target: firstInnings ? firstInnings.runs + 1 : null,
  };
}

function serializeMatch(match: MatchRow, scoreboard: ReturnType<typeof buildScoreboard>) {
  return {
    id: match.public_id,
    db_id: match.id,
    team1: match.team1,
    team2: match.team2,
    status: match.status,
    current_innings: match.current_innings,
    created_at: match.created_at,
    scoreboard,
    balls_url: `/api/matches/${encodeURIComponent(match.public_id)}/balls`,
  };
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
    const aggMap = new Map<string, InningsAggregate[]>();
    if (matchIds.length > 0) {
      const aggResult = await pool.query<InningsAggregate>(
        `select match_id, innings,
                sum(runs + extras)::int as runs,
                sum(wickets)::int as wickets,
                count(*) filter (where is_legal)::int as legal_balls
         from public.balls
         where match_id = any($1::uuid[])
         group by match_id, innings
         order by match_id, innings`,
        [matchIds]
      );
      for (const row of aggResult.rows) {
        const list = aggMap.get(row.match_id) ?? [];
        list.push(row);
        aggMap.set(row.match_id, list);
      }
    }

    const matches = matchesResult.rows.map((m) =>
      serializeMatch(m, buildScoreboard(m, aggMap.get(m.id) ?? []))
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

    const sinceResult = parseNonNegativeInt(req.query.since, "since", Number.MAX_SAFE_INTEGER);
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
