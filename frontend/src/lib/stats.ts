import type { Batter, Bowler, Match } from "./demo-data";
import type { ApiMatch, BallRecord, InningsScoreboard, Scoreboard } from "./api-types";

export const BALLS_PER_OVER = 6;
const MAX_OVERS = 20;
const MAX_LEGAL_BALLS = MAX_OVERS * BALLS_PER_OVER;

export function formatOvers(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / BALLS_PER_OVER)}.${safe % BALLS_PER_OVER}`;
}

export function formatRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return (runs / (legalBalls / BALLS_PER_OVER)).toFixed(2);
}

export function formatStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return "0.00";
  return ((runs / balls) * 100).toFixed(2);
}

export function battingTeamForInnings(match: Pick<ApiMatch, "team1" | "team2">, innings: number): string {
  return innings % 2 === 1 ? match.team2 : match.team1;
}

export function bowlingTeamForInnings(match: Pick<ApiMatch, "team1" | "team2">, innings: number): string {
  return innings % 2 === 1 ? match.team1 : match.team2;
}

function makeInnings(match: Pick<ApiMatch, "team1" | "team2">, innings: number): InningsScoreboard {
  return {
    innings,
    batting_team: battingTeamForInnings(match, innings),
    bowling_team: bowlingTeamForInnings(match, innings),
    runs: 0,
    wickets: 0,
    extras: 0,
    overs: "0.0",
    legal_balls: 0,
    run_rate: "0.00",
  };
}

function finalizeInnings(row: InningsScoreboard): InningsScoreboard {
  return {
    ...row,
    overs: formatOvers(row.legal_balls),
    run_rate: formatRunRate(row.runs, row.legal_balls),
  };
}

function withTarget(
  innings: InningsScoreboard[],
  currentInnings: number
): Scoreboard {
  const previousOdd = [...innings]
    .filter((i) => i.innings < currentInnings && i.innings % 2 === 1)
    .sort((a, b) => b.innings - a.innings)[0];
  const target = currentInnings % 2 === 0 && previousOdd ? previousOdd.runs + 1 : null;
  return {
    innings,
    current: innings.find((i) => i.innings === currentInnings) ?? innings.at(-1) ?? null,
    target,
  };
}

function applyBallToRow(row: InningsScoreboard, ball: BallRecord): InningsScoreboard {
  return finalizeInnings({
    ...row,
    runs: row.runs + ball.runs + ball.extras,
    extras: row.extras + ball.extras,
    wickets: row.wickets + ball.wickets,
    legal_balls: row.legal_balls + (ball.is_legal ? 1 : 0),
  });
}

/** Pure incremental scoreboard update on a newly delivered ball. */
export function applyBallToScoreboard(
  scoreboard: Scoreboard,
  match: Pick<ApiMatch, "team1" | "team2" | "current_innings">,
  ball: BallRecord
): Scoreboard {
  const rows = [...scoreboard.innings];
  const index = rows.findIndex((i) => i.innings === ball.innings);
  if (index >= 0) {
    rows[index] = applyBallToRow(rows[index], ball);
  } else {
    rows.push(applyBallToRow(makeInnings(match, ball.innings), ball));
  }
  rows.sort((a, b) => a.innings - b.innings);
  const currentInnings = Math.max(match.current_innings, ball.innings);
  return withTarget(rows, currentInnings);
}

function sumBallsForInnings(balls: readonly BallRecord[], innings: number) {
  let runs = 0;
  let extras = 0;
  let wickets = 0;
  let legalBalls = 0;
  for (const ball of balls) {
    if (ball.innings !== innings) continue;
    runs += ball.runs + ball.extras;
    extras += ball.extras;
    wickets += ball.wickets;
    if (ball.is_legal) legalBalls += 1;
  }
  return { runs, extras, wickets, legalBalls };
}

/**
 * Reconciles the API scoreboard (authoritative for completed innings) with the
 * recent-ball window. Only replaces the current innings when the window covers
 * all of its deliveries, so older deliveries are never double-counted.
 */
export function buildScoreboardFromRecentBalls(
  match: ApiMatch,
  recentBalls: readonly BallRecord[]
): Scoreboard {
  const base = match.scoreboard;
  const currentInnings = match.current_innings;
  const currentRow = base.current;
  const delta = sumBallsForInnings(recentBalls, currentInnings);
  const rows = [...base.innings];
  const index = rows.findIndex((i) => i.innings === currentInnings);

  // The window covers the whole current innings when ball totals equal the
  // API's current innings totals.
  const coversCurrentInnings =
    currentRow !== null &&
    delta.runs === currentRow.runs &&
    delta.wickets === currentRow.wickets &&
    delta.legalBalls === currentRow.legal_balls &&
    delta.extras === currentRow.extras;

  if (coversCurrentInnings) {
    const row = index >= 0 ? rows[index] : makeInnings(match, currentInnings);
    rows[index >= 0 ? index : rows.length] = finalizeInnings({
      ...row,
      runs: delta.runs,
      extras: delta.extras,
      wickets: delta.wickets,
      legal_balls: delta.legalBalls,
    });
  } else if (index < 0) {
    rows.push(makeInnings(match, currentInnings));
  }
  rows.sort((a, b) => a.innings - b.innings);
  return withTarget(rows, currentInnings);
}

const TEAM_FLAGS: Record<string, string> = {
  India: "🇮🇳",
  Australia: "🇦🇺",
  England: "🏴",
  "South Africa": "🇿🇦",
  "New Zealand": "🇳🇿",
  Pakistan: "🇵🇰",
  Bangladesh: "🇧🇩",
  "Sri Lanka": "🇱🇰",
  "West Indies": "🌴",
};

const TEAM_SHORTS: Record<string, string> = {
  India: "IND",
  Australia: "AUS",
  England: "ENG",
  "South Africa": "SA",
  "New Zealand": "NZ",
  Pakistan: "PAK",
  Bangladesh: "BAN",
  "Sri Lanka": "SL",
  "West Indies": "WI",
};

function flagFor(name: string): string {
  return TEAM_FLAGS[name] ?? name.charAt(0).toUpperCase();
}

function shortFor(name: string): string {
  return TEAM_SHORTS[name] ?? name.slice(0, 3).toUpperCase();
}

export interface HeroStats {
  target: number | null;
  need: number | null;
  ballsRemaining: number | null;
  currentRunRate: string;
  requiredRunRate: string;
}

export function deriveHeroStats(scoreboard: Scoreboard): HeroStats {
  const current = scoreboard.current;
  const target = scoreboard.target;
  const isChase = current !== null && target !== null && current.innings % 2 === 0;
  const need = isChase ? Math.max(0, target - current.runs) : null;
  const ballsRemaining = isChase ? Math.max(0, MAX_LEGAL_BALLS - current.legal_balls) : null;
  const requiredRunRate =
    need !== null && ballsRemaining !== null && ballsRemaining > 0
      ? formatRunRate(need, ballsRemaining)
      : "—";
  return {
    target,
    need,
    ballsRemaining,
    currentRunRate: current?.run_rate ?? "0.00",
    requiredRunRate,
  };
}

/** Neutral, database-grounded view of the match for the existing UI components. */
export function deriveMatchView(match: ApiMatch, scoreboard: Scoreboard): Match {
  const teamAInnings = [...scoreboard.innings]
    .filter((i) => i.batting_team === match.team1)
    .sort((a, b) => b.innings - a.innings)[0];
  const teamBInnings = [...scoreboard.innings]
    .filter((i) => i.batting_team === match.team2)
    .sort((a, b) => b.innings - a.innings)[0];
  const current = scoreboard.current;
  const hero = deriveHeroStats(scoreboard);
  const battingTeam = current?.batting_team ?? match.team1;

  const needText =
    hero.need !== null && hero.ballsRemaining !== null
      ? hero.need === 0
        ? `${battingTeam} reached the target`
        : `${battingTeam} need ${hero.need} ${hero.need === 1 ? "run" : "runs"} in ${hero.ballsRemaining} ${hero.ballsRemaining === 1 ? "ball" : "balls"}`
      : current
        ? `${battingTeam} batting • Innings ${current.innings}, ${current.overs} overs`
        : "Waiting for the first delivery";

  const firstInnings = [...scoreboard.innings].sort((a, b) => a.innings - b.innings)[0];
  const info = firstInnings
    ? `${firstInnings.batting_team} batted first • ${scoreboard.innings.length} innings recorded`
    : "Scores update live from the match database";

  return {
    id: match.id,
    tournament: "Krikbuzz Live • Continuous demo match",
    venue: "Live match database",
    status: match.status === "live" ? "live" : match.status === "completed" ? "completed" : "upcoming",
    statusText:
      match.status === "live" && current
        ? `Innings ${current.innings} • ${shortFor(battingTeam)} batting`
        : `Match ${match.status}`,
    teamA: {
      name: match.team1,
      short: shortFor(match.team1),
      flag: flagFor(match.team1),
      runs: teamAInnings?.runs ?? 0,
      wickets: teamAInnings?.wickets ?? 0,
      overs: teamAInnings?.overs ?? "0.0",
      runRate: teamAInnings?.run_rate ?? "0.00",
    },
    teamB: {
      name: match.team2,
      short: shortFor(match.team2),
      flag: flagFor(match.team2),
      runs: teamBInnings?.runs ?? 0,
      wickets: teamBInnings?.wickets ?? 0,
      overs: teamBInnings?.overs ?? "0.0",
      runRate: teamBInnings?.run_rate ?? "0.00",
    },
    toss: info,
    need: needText,
    battingTeam: battingTeam === match.team1 ? "A" : "B",
  };
}

const EXTRA_EVENTS = new Set(["wide", "no_ball", "bye", "leg_bye"]);

/** Batting figures derived from recent deliveries of the active innings. */
export function deriveBattingStats(balls: readonly BallRecord[], innings: number): Batter[] {
  const byBatter = new Map<string, Batter>();
  let lastBatsman: string | null = null;

  for (const ball of balls) {
    if (ball.innings !== innings) continue;
    lastBatsman = ball.batsman;
    const row = byBatter.get(ball.batsman) ?? {
      name: ball.batsman,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: "0.00",
      isOut: false,
      isStriker: false,
    };
    row.runs += ball.runs;
    if (ball.is_legal && !EXTRA_EVENTS.has(ball.event_type)) row.balls += 1;
    if (ball.event_type === "boundary") row.fours += 1;
    if (ball.event_type === "six") row.sixes += 1;
    if (ball.wickets > 0) row.isOut = true;
    byBatter.set(ball.batsman, row);
  }

  const result = [...byBatter.values()].map((row) => ({
    ...row,
    strikeRate: formatStrikeRate(row.runs, row.balls),
    isStriker: row.name === lastBatsman && !row.isOut,
  }));
  return result.sort((a, b) => b.runs - a.runs || a.balls - b.balls).slice(0, 8);
}

/** Bowling figures derived from recent deliveries of the active innings. */
export function deriveBowlingStats(balls: readonly BallRecord[], innings: number): Bowler[] {
  const byBowler = new Map<string, { name: string; legal: number; runs: number; wickets: number }>();
  const oversByBowler = new Map<string, Map<number, { runs: number; legal: number }>>();
  let lastBowler: string | null = null;

  for (const ball of balls) {
    if (ball.innings !== innings) continue;
    lastBowler = ball.bowler;
    const row = byBowler.get(ball.bowler) ?? {
      name: ball.bowler,
      legal: 0,
      runs: 0,
      wickets: 0,
    };
    const isBowlerLegal = ball.is_legal && ball.event_type !== "wide" && ball.event_type !== "no_ball";
    if (isBowlerLegal) row.legal += 1;
    row.runs += ball.runs + ball.extras;
    row.wickets += ball.wickets;
    byBowler.set(ball.bowler, row);

    const overMap = oversByBowler.get(ball.bowler) ?? new Map<number, { runs: number; legal: number }>();
    const over = overMap.get(ball.over_number) ?? { runs: 0, legal: 0 };
    over.runs += ball.runs + ball.extras;
    if (isBowlerLegal) over.legal += 1;
    overMap.set(ball.over_number, over);
    oversByBowler.set(ball.bowler, overMap);
  }

  const result: Bowler[] = [...byBowler.values()].map((row) => {
    const oversMap = oversByBowler.get(row.name);
    const maidens = oversMap
      ? [...oversMap.values()].filter((over) => over.legal >= BALLS_PER_OVER && over.runs === 0).length
      : 0;
    return {
      name: row.name,
      overs: formatOvers(row.legal),
      maidens,
      runs: row.runs,
      wickets: row.wickets,
      economy: formatRunRate(row.runs, row.legal),
      isBowling: row.name === lastBowler,
    };
  });
  return result.sort((a, b) => b.wickets - a.wickets || Number(a.economy) - Number(b.economy)).slice(0, 8);
}
