/**
 * Pure scoreboard calculations shared by the match API and the ball simulator.
 * No database or socket dependencies so the cricket rules can be unit tested.
 */

export interface MatchInfo {
  id: string;
  public_id: string;
  team1: string;
  team2: string;
  status: string;
  current_innings: number;
}

export interface BallScoreInput {
  seq?: number;
  innings: number;
  over_number?: number;
  ball_number?: number;
  batsman?: string;
  bowler?: string;
  runs: number;
  extras: number;
  wickets: number;
  is_legal: boolean;
  event_type?: string;
}

export interface InningsAggregate {
  innings: number;
  /** Team total: batsman runs + extras. */
  runs: number;
  runs_batted: number;
  extras: number;
  wickets: number;
  /** Legal deliveries only (excludes wides and no-balls). */
  legal_balls: number;
}

export interface InningsScoreboard {
  innings: number;
  batting_team: string;
  bowling_team: string;
  runs: number;
  wickets: number;
  extras: number;
  overs: string;
  legal_balls: number;
  run_rate: string;
}

export interface Scoreboard {
  innings: InningsScoreboard[];
  current: InningsScoreboard | null;
  target: number | null;
}

export const BALLS_PER_OVER = 6;

/** Format legal deliveries as cricket overs ("17 legal balls" -> "2.5"). */
export function formatOvers(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / BALLS_PER_OVER)}.${safe % BALLS_PER_OVER}`;
}

/** Runs per over (uses legal deliveries only). */
export function formatRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return (runs / (legalBalls / BALLS_PER_OVER)).toFixed(2);
}

/**
 * Aggregate ball events into per-innings totals.
 * - Team runs = runs + extras (wides, no-balls, byes, leg-byes all included).
 * - Legal deliveries = count of is_legal === true (wides / no-balls excluded).
 * - Wickets counted separately from runs.
 */
export function aggregateInnings(balls: readonly BallScoreInput[]): Map<number, InningsAggregate> {
  const map = new Map<number, InningsAggregate>();

  for (const ball of balls) {
    const agg = map.get(ball.innings) ?? {
      innings: ball.innings,
      runs: 0,
      runs_batted: 0,
      extras: 0,
      wickets: 0,
      legal_balls: 0,
    };
    agg.runs += ball.runs + ball.extras;
    agg.runs_batted += ball.runs;
    agg.extras += ball.extras;
    agg.wickets += ball.wickets;
    if (ball.is_legal) agg.legal_balls += 1;
    map.set(ball.innings, agg);
  }

  return new Map([...map.entries()].sort((a, b) => a[0] - b[0]));
}

/** Batting team alternates per innings pair: odd = team2, even = team1. */
export function battingTeamForInnings(match: Pick<MatchInfo, "team1" | "team2">, innings: number): string {
  return innings % 2 === 1 ? match.team2 : match.team1;
}

export function bowlingTeamForInnings(match: Pick<MatchInfo, "team1" | "team2">, innings: number): string {
  return innings % 2 === 1 ? match.team1 : match.team2;
}

/**
 * Build the API scoreboard from per-innings aggregates.
 * The active innings is always present (0/0 if no delivery yet).
 * Target applies to the chasing (even) innings of each pair: previous odd innings runs + 1.
 */
export function buildScoreboard(
  match: Pick<MatchInfo, "team1" | "team2" | "current_innings">,
  aggregates: readonly InningsAggregate[] | Map<number, InningsAggregate>
): Scoreboard {
  const aggList = aggregates instanceof Map
    ? [...aggregates.values()].sort((a, b) => a.innings - b.innings)
    : [...aggregates].sort((a, b) => a.innings - b.innings);
  const aggByInnings = new Map(aggList.map((a) => [a.innings, a]));

  // Ensure the current innings is represented even before its first delivery.
  if (!aggByInnings.has(match.current_innings)) {
    aggByInnings.set(match.current_innings, {
      innings: match.current_innings,
      runs: 0,
      runs_batted: 0,
      extras: 0,
      wickets: 0,
      legal_balls: 0,
    });
  }

  const inningsList: InningsScoreboard[] = [...aggByInnings.values()]
    .sort((a, b) => a.innings - b.innings)
    .map((agg) => ({
      innings: agg.innings,
      batting_team: battingTeamForInnings(match, agg.innings),
      bowling_team: bowlingTeamForInnings(match, agg.innings),
      runs: agg.runs,
      wickets: agg.wickets,
      extras: agg.extras,
      overs: formatOvers(agg.legal_balls),
      legal_balls: agg.legal_balls,
      run_rate: formatRunRate(agg.runs, agg.legal_balls),
    }));

  const current = inningsList.find((i) => i.innings === match.current_innings) ?? inningsList.at(-1) ?? null;

  // Even innings chase the most recently completed odd innings of the pair.
  const previousOddInnings = inningsList
    .filter((i) => i.innings < match.current_innings && i.innings % 2 === 1)
    .at(-1);
  const target = match.current_innings % 2 === 0 && previousOddInnings
    ? previousOddInnings.runs + 1
    : null;

  return { innings: inningsList, current, target };
}

export interface InningsProgress {
  innings: number;
  runs: number;
  wickets: number;
  legal_balls: number;
  max_seq: number;
  last_ball: { over_number: number; ball_number: number; is_legal: boolean } | null;
}

export interface SimulatorRules {
  max_overs: number;
  max_wickets: number;
  max_ball_number: number;
}

export const DEFAULT_SIMULATOR_RULES: SimulatorRules = {
  max_overs: 20,
  max_wickets: 10,
  max_ball_number: 20, // matches balls_ball_number_valid constraint
};

export interface NextDeliveryState {
  seq: number;
  innings: number;
  over_number: number;
  ball_number: number;
}

/**
 * Deterministically derive the next delivery's sequence number, innings, over
 * and ball number from the persisted state recovered from PostgreSQL.
 *
 * `last_ball` is the final delivery of the current innings (by seq).
 */
export function deriveNextDeliveryState(
  progress: InningsProgress,
  rules: SimulatorRules = DEFAULT_SIMULATOR_RULES
): NextDeliveryState {
  const seq = progress.max_seq + 1;
  const over_number = Math.floor(progress.legal_balls / BALLS_PER_OVER);

  let ball_number = 1;
  if (progress.last_ball) {
    // ball_number increments on every delivery of the over, including extras.
    ball_number = progress.last_ball.over_number === over_number
      ? progress.last_ball.ball_number + 1
      : 1;
  }
  ball_number = Math.min(Math.max(1, ball_number), rules.max_ball_number);

  return { seq, innings: progress.innings, over_number, ball_number };
}

/** Innings ends on all out, overs limit, or the chase target being reached. */
export function shouldEndInnings(
  progressAfterBall: Pick<InningsProgress, "innings" | "runs" | "wickets" | "legal_balls">,
  target: number | null,
  rules: SimulatorRules = DEFAULT_SIMULATOR_RULES
): boolean {
  const isChase = progressAfterBall.innings % 2 === 0;
  return (
    progressAfterBall.wickets >= rules.max_wickets ||
    progressAfterBall.legal_balls >= rules.max_overs * BALLS_PER_OVER ||
    (isChase && target !== null && progressAfterBall.runs >= target)
  );
}
