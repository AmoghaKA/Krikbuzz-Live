import type { BallScoreInput } from "./scoreboard";

export type BallEventType =
  | "dot"
  | "run"
  | "boundary"
  | "six"
  | "wicket"
  | "wide"
  | "no_ball"
  | "bye"
  | "leg_bye";

/** A single generated delivery outcome; seq/innings/over are assigned by the simulator. */
export interface BallDraft extends Pick<BallScoreInput, "runs" | "extras" | "wickets" | "is_legal"> {
  event_type: BallEventType;
  /** Runs scored off the bat. */
  runs: number;
  /** Extra runs (wide, no-ball penalty, byes, leg-byes). */
  extras: number;
  /** Wickets on this delivery. */
  wickets: number;
  /** False for wides and no-balls; true for all other deliveries. */
  is_legal: boolean;
}

export type Rng = () => number;

/**
 * T20-style delivery outcome weights (normalized at pick time).
 * Roughly: ~50% scoring shots, ~30% dots, ~4.5% wickets, ~7% illegal deliveries.
 */
export const EVENT_WEIGHTS: Readonly<Record<BallEventType, number>> = {
  dot: 27,
  run: 30,
  boundary: 13,
  six: 7,
  wicket: 4.5,
  wide: 3.5,
  no_ball: 1.5,
  bye: 1.5,
  leg_bye: 1.5,
};

const EVENT_ORDER = Object.keys(EVENT_WEIGHTS) as BallEventType[];
const TOTAL_WEIGHT = EVENT_ORDER.reduce((sum, key) => sum + EVENT_WEIGHTS[key], 0);

function pickWeighted<T>(rng: Rng, entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let threshold = Math.min(Math.max(0, rng()), 0.999999999999) * total;
  for (const [value, weight] of entries) {
    threshold -= weight;
    if (threshold < 0) return value;
  }
  return entries[entries.length - 1][0];
}

function pickEvent(rng: Rng): BallEventType {
  return pickWeighted(rng, EVENT_ORDER.map((event) => [event, EVENT_WEIGHTS[event]] as const));
}

/**
 * Generate one realistic cricket delivery.
 * An injectable RNG makes the generator deterministic for tests.
 */
export function generateBall(rng: Rng = Math.random): BallDraft {
  const event = pickEvent(rng);

  switch (event) {
    case "dot":
      return { event_type: event, runs: 0, extras: 0, wickets: 0, is_legal: true };

    case "run": {
      const runs = pickWeighted(rng, [[1, 70], [2, 23], [3, 7]] as const);
      return { event_type: event, runs, extras: 0, wickets: 0, is_legal: true };
    }

    case "boundary":
      return { event_type: event, runs: 4, extras: 0, wickets: 0, is_legal: true };

    case "six":
      return { event_type: event, runs: 6, extras: 0, wickets: 0, is_legal: true };

    case "wicket":
      return { event_type: event, runs: 0, extras: 0, wickets: 1, is_legal: true };

    case "wide": {
      // Usually 1 wide, occasionally 2/3/4 (wide + boundary).
      const extras = pickWeighted(rng, [[1, 85], [2, 10], [3, 4], [4, 1]] as const);
      return { event_type: event, runs: 0, extras, wickets: 0, is_legal: false };
    }

    case "no_ball": {
      // 1 penalty run plus any runs scored off the bat on the illegal delivery.
      const runs = pickWeighted(rng, [[0, 60], [1, 20], [2, 8], [3, 2], [4, 10]] as const);
      return { event_type: event, runs, extras: 1, wickets: 0, is_legal: false };
    }

    case "bye":
    case "leg_bye": {
      const extras = pickWeighted(rng, [[1, 70], [2, 25], [3, 5]] as const);
      return { event_type: event, runs: 0, extras, wickets: 0, is_legal: true };
    }
  }
}

/** Rotate the striker as wickets fall; bowler changes each over. */
export function pickPlayer(lineup: readonly string[], index: number, rng: Rng = Math.random): string {
  if (lineup.length === 0) return "Unknown Player";
  const offset = lineup.length > 1 ? Math.floor(rng() * lineup.length) : 0;
  return lineup[((index + offset) % lineup.length + lineup.length) % lineup.length];
}
