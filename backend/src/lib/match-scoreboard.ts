import type { Pool, PoolClient } from "pg";
import {
  buildScoreboard,
  type InningsAggregate,
  type MatchInfo,
  type Scoreboard,
} from "./scoreboard";

export interface MatchRow extends MatchInfo {
  created_at: Date | string;
}

export interface DbAggregateRow {
  match_id?: string;
  innings: number;
  /** Team total: runs + extras. */
  runs: number;
  runs_batted: number;
  extras: number;
  wickets: number;
  legal_balls: number;
}

export type Queryable = Pick<Pool, "query"> | Pick<PoolClient, "query">;

const AGGREGATE_SELECT = `
  select innings,
         sum(runs + extras)::int as runs,
         sum(runs)::int as runs_batted,
         sum(extras)::int as extras,
         sum(wickets)::int as wickets,
         count(*) filter (where is_legal)::int as legal_balls
  from public.balls
  where match_id = $1
  group by innings
  order by innings
`;

export function toInningsAggregate(row: DbAggregateRow): InningsAggregate {
  return {
    innings: row.innings,
    runs: row.runs,
    runs_batted: row.runs_batted,
    extras: row.extras,
    wickets: row.wickets,
    legal_balls: row.legal_balls,
  };
}

export function groupDbAggregatesByMatch(
  rows: readonly DbAggregateRow[]
): Map<string, Map<number, InningsAggregate>> {
  const byMatch = new Map<string, Map<number, InningsAggregate>>();
  for (const row of rows) {
    if (!row.match_id) continue;
    const list = byMatch.get(row.match_id) ?? new Map<number, InningsAggregate>();
    list.set(row.innings, toInningsAggregate(row));
    byMatch.set(row.match_id, list);
  }
  return byMatch;
}

/** Load persisted scoreboard aggregates for one match using the supplied client/transaction. */
export async function loadInningsAggregates(
  db: Queryable,
  matchId: string
): Promise<Map<number, InningsAggregate>> {
  const res = await db.query<DbAggregateRow>(AGGREGATE_SELECT, [matchId]);
  return new Map(res.rows.map((row) => [row.innings, toInningsAggregate(row)]));
}

export async function loadScoreboard(db: Queryable, match: MatchRow): Promise<Scoreboard> {
  const aggregates = await loadInningsAggregates(db, match.id);
  return buildScoreboard(match, aggregates);
}

export function serializeMatch(match: MatchRow, scoreboard: Scoreboard) {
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
