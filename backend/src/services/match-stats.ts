import { loadInningsAggregates, type MatchRow, type Queryable } from "../lib/match-scoreboard";
import { buildScoreboard } from "../lib/scoreboard";
import type { RecentDelivery, TopScorer, VerifiedMatchFacts } from "../lib/ask-the-match";

interface TopScorerRow {
  batsman: string;
  runs: number;
}

interface MatchTotalsRow {
  runs: number;
  wickets: number;
  balls: number;
}

interface LastBallRow {
  over_number: number;
  ball_number: number;
}

interface RecentDeliveryRow extends RecentDelivery {
  is_legal: boolean;
}

/**
 * Builds the complete verified match fact set from PostgreSQL.
 * Every statistic returned here is computed by backend SQL/aggregation so the
 * AI layer never has to infer or guess a number.
 */
export async function loadVerifiedMatchFacts(
  db: Queryable,
  match: MatchRow
): Promise<VerifiedMatchFacts> {
  // Run on a single client to avoid exhausting pooled connections per request.
  const aggregates = await loadInningsAggregates(db, match.id);
  const totalsRes = await db.query<MatchTotalsRow>(
    `select coalesce(sum(runs + extras), 0)::int as runs,
            coalesce(sum(wickets), 0)::int as wickets,
            count(*)::int as balls
     from public.balls
     where match_id = $1`,
    [match.id]
  );
  const scorersRes = await db.query<TopScorerRow>(
    `select batsman, sum(runs)::int as runs
     from public.balls
     where match_id = $1
     group by batsman
     order by runs desc, batsman asc`,
    [match.id]
  );
  const recentRes = await db.query<RecentDeliveryRow>(
    `select seq, innings, over_number, ball_number, batsman, bowler,
            runs, extras, wickets, is_legal, event_type
     from public.balls
     where match_id = $1
     order by seq desc
     limit 5`,
    [match.id]
  );
  const lastBallRes = await db.query<LastBallRow>(
    `select over_number, ball_number
     from public.balls
     where match_id = $1 and innings = $2
     order by seq desc
     limit 1`,
    [match.id, match.current_innings]
  );

  const totals = totalsRes.rows[0] ?? { runs: 0, wickets: 0, balls: 0 };

  // All players tied for the highest positive batting-run total.
  const topRuns = scorersRes.rows.find((r) => r.runs > 0)?.runs ?? null;
  const topScorers: TopScorer[] =
    topRuns === null
      ? []
      : scorersRes.rows
          .filter((r) => r.runs === topRuns)
          .map((r) => ({ batsman: r.batsman, runs: r.runs }));

  const lastBall = lastBallRes.rows[0];

  return {
    match_id: match.id,
    public_id: match.public_id,
    team1: match.team1,
    team2: match.team2,
    status: match.status,
    current_innings: match.current_innings,
    scoreboard: buildScoreboard(match, aggregates),
    match_totals: {
      runs: Number(totals.runs),
      wickets: Number(totals.wickets),
      balls: Number(totals.balls),
    },
    top_scorers: topScorers,
    current_over: lastBall ? `${lastBall.over_number}.${lastBall.ball_number}` : null,
    recent_deliveries: recentRes.rows.reverse(),
  };
}
