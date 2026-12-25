import type { Server } from "socket.io";
import { pool } from "../db/pool";
import { generateBall, pickPlayer, type BallDraft, type Rng } from "../lib/ball-generator";
import { loadScoreboard, type MatchRow } from "../lib/match-scoreboard";
import {
  DEFAULT_SIMULATOR_RULES,
  deriveNextDeliveryState,
  shouldEndInnings,
  type InningsProgress,
  type Scoreboard,
  type SimulatorRules,
} from "../lib/scoreboard";

export const DEMO_PUBLIC_ID = "demo";
/** Fixed advisory lock key so multiple backend processes cannot race on the demo match. */
export const SIMULATOR_LOCK_KEY = 88421001;
const DEFAULT_INTERVAL_MS = 3000;
const MAX_INNINGS = 32767; // smallint upper bound (balls / matches innings check)

const SQUADS: Record<string, { batting: string[]; bowling: string[] }> = {
  India: {
    batting: [
      "Rohit Sharma", "Virat Kohli", "Rishabh Pant", "Suryakumar Yadav",
      "Hardik Pandya", "Ravindra Jadeja", "Axar Patel", "KL Rahul",
      "Kuldeep Yadav", "Jasprit Bumrah", "Mohammed Siraj",
    ],
    bowling: [
      "Jasprit Bumrah", "Mohammed Siraj", "Kuldeep Yadav", "Axar Patel",
      "Hardik Pandya", "Ravindra Jadeja",
    ],
  },
  Australia: {
    batting: [
      "David Warner", "Mitchell Marsh", "Steve Smith", "Marnus Labuschagne",
      "Glenn Maxwell", "Alex Carey", "Pat Cummins", "Mitchell Starc",
      "Adam Zampa", "Josh Hazlewood",
    ],
    bowling: [
      "Mitchell Starc", "Pat Cummins", "Adam Zampa", "Josh Hazlewood",
      "Glenn Maxwell",
    ],
  },
};

const FALLBACK_SQUAD = {
  batting: ["Batsman 1", "Batsman 2", "Batsman 3", "Batsman 4", "Batsman 5"],
  bowling: ["Bowler 1", "Bowler 2", "Bowler 3", "Bowler 4"],
};

export interface BallRow {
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

export interface SimulatorTickResult {
  ball: BallRow;
  scoreboard: Scoreboard;
  current_innings: number;
  innings_switched: boolean;
}

export interface SimulatorOptions {
  intervalMs?: number;
  rng?: Rng;
  rules?: SimulatorRules;
  /** Called after COMMIT for every persisted delivery (e.g. native /ws engine). */
  onBall?: (ball: BallRow, matchPublicId: string) => void;
}

interface RecoveredState {
  max_seq: number;
  runs: number;
  wickets: number;
  legal_balls: number;
  previous_odd_runs: number;
  last_over: number | null;
  last_ball_number: number | null;
  last_is_legal: boolean | null;
}

/**
 * Persists one delivery per tick inside a locked PostgreSQL transaction and
 * broadcasts only after COMMIT. Recovers seq / innings / over state from the
 * database on every tick, so restarts continue seamlessly.
 */
export class BallSimulator {
  readonly intervalMs: number;
  private readonly io: Server;
  private readonly rng: Rng;
  private readonly rules: SimulatorRules;
  private readonly onBall?: (ball: BallRow, matchPublicId: string) => void;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tickInFlight = false;
  private _running = false;

  constructor(io: Server, options: SimulatorOptions = {}) {
    this.io = io;
    this.intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
    this.rng = options.rng ?? Math.random;
    this.rules = options.rules ?? DEFAULT_SIMULATOR_RULES;
    this.onBall = options.onBall;
  }

  get isRunning(): boolean {
    return this._running;
  }

  start(): void {
    if (this._running) return;
    this._running = true;
    console.log(`[simulator] started demo match "${DEMO_PUBLIC_ID}" (${this.intervalMs}ms cadence)`);
    void this.tick();
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this._running = false;
    if (activeSimulator === this) activeSimulator = null;
    console.log("[simulator] stopped");
  }

  /** Safe to call from timer and externally; ignores overlapping ticks. */
  async tick(): Promise<SimulatorTickResult | null> {
    if (!this._running || this.tickInFlight) return null;
    this.tickInFlight = true;
    try {
      return await this.generateAndPersistBall();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[simulator] tick failed:", message);
      return null;
    } finally {
      this.tickInFlight = false;
    }
  }

  /** One full transactional delivery, usable for smoke tests without the timer. */
  async generateAndPersistBall(): Promise<SimulatorTickResult | null> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Transaction-scoped advisory lock works even behind PgBouncer transaction
      // pooling, preventing concurrent simulator instances from double-emitting.
      const lock = await client.query<{ locked: boolean }>(
        "select pg_try_advisory_xact_lock($1::bigint) as locked",
        [SIMULATOR_LOCK_KEY]
      );
      if (!lock.rows[0]?.locked) {
        await client.query("ROLLBACK");
        return null; // Another simulator instance owns this tick.
      }

      // Lock the match row to serialize seq allocation and innings transitions.
      const matchRes = await client.query<MatchRow>(
        `select id, public_id, team1, team2, status, current_innings, created_at
         from public.matches
         where public_id = $1
         for update`,
        [DEMO_PUBLIC_ID]
      );
      const match = matchRes.rows[0];
      if (!match) {
        await client.query("ROLLBACK");
        console.warn(`[simulator] demo match "${DEMO_PUBLIC_ID}" not found`);
        return null;
      }

      // Recover latest seq, active innings totals and last delivery from PostgreSQL.
      const stateRes = await client.query<RecoveredState>(
        `select
           coalesce((select max(seq) from public.balls where match_id = $1), 0)::int as max_seq,
           coalesce((select sum(runs + extras) from public.balls where match_id = $1 and innings = $2), 0)::int as runs,
           coalesce((select sum(wickets) from public.balls where match_id = $1 and innings = $2), 0)::int as wickets,
           coalesce((select count(*) filter (where is_legal) from public.balls where match_id = $1 and innings = $2), 0)::int as legal_balls,
           coalesce((select sum(runs + extras) from public.balls where match_id = $1 and innings = $2 - 1), 0)::int as previous_odd_runs,
           (select over_number from public.balls where match_id = $1 and innings = $2 order by seq desc limit 1) as last_over,
           (select ball_number from public.balls where match_id = $1 and innings = $2 order by seq desc limit 1) as last_ball_number,
           (select is_legal from public.balls where match_id = $1 and innings = $2 order by seq desc limit 1) as last_is_legal`,
        [match.id, match.current_innings]
      );
      const s = stateRes.rows[0];
      const progress: InningsProgress = {
        innings: match.current_innings,
        runs: s.runs,
        wickets: s.wickets,
        legal_balls: s.legal_balls,
        max_seq: s.max_seq,
        last_ball: s.last_over !== null && s.last_ball_number !== null
          ? { over_number: s.last_over, ball_number: s.last_ball_number, is_legal: s.last_is_legal === true }
          : null,
      };
      const target = match.current_innings % 2 === 0 ? s.previous_odd_runs + 1 : null;
      const next = deriveNextDeliveryState(progress, this.rules);
      const ball = generateBall(this.rng);
      const players = selectPlayers(match, ball, progress.wickets, next.over_number, this.rng);

      const insertRes = await client.query<BallRow>(
        `insert into public.balls
           (match_id, seq, innings, over_number, ball_number,
            batsman, bowler, runs, extras, wickets, is_legal, event_type)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::public.ball_event_type)
         returning id, match_id, seq, innings, over_number, ball_number,
                   batsman, bowler, runs, extras, wickets, is_legal, event_type, created_at`,
        [
          match.id, next.seq, next.innings, next.over_number, next.ball_number,
          players.batsman, players.bowler, ball.runs, ball.extras, ball.wickets,
          ball.is_legal, ball.event_type,
        ]
      );
      const insertedBall = insertRes.rows[0];

      const postBallProgress = {
        innings: next.innings,
        runs: progress.runs + ball.runs + ball.extras,
        wickets: progress.wickets + ball.wickets,
        legal_balls: progress.legal_balls + (ball.is_legal ? 1 : 0),
      };
      const inningsSwitched = shouldEndInnings(postBallProgress, target, this.rules);
      const currentInnings = inningsSwitched
        ? (match.current_innings >= MAX_INNINGS ? 1 : match.current_innings + 1)
        : match.current_innings;

      if (inningsSwitched) {
        await client.query(
          `update public.matches set current_innings = $2, status = 'live' where id = $1`,
          [match.id, currentInnings]
        );
      }

      // Derived from committed-to-be rows within the same transaction.
      const scoreboard = await loadScoreboard(client, { ...match, current_innings: currentInnings });
      await client.query("COMMIT");

      // Persisted in PostgreSQL before broadcasting to clients.
      this.broadcast(insertedBall, scoreboard, currentInnings, inningsSwitched);
      return { ball: insertedBall, scoreboard, current_innings: currentInnings, innings_switched: inningsSwitched };
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch { /* ignore rollback errors */ }
      throw err;
    } finally {
      client.release();
    }
  }

  private broadcast(
    ball: BallRow,
    scoreboard: Scoreboard,
    currentInnings: number,
    inningsSwitched: boolean
  ): void {
    const matchId = DEMO_PUBLIC_ID;
    this.onBall?.(ball, matchId);
    this.io.emit("ball", { match_id: matchId, ball, scoreboard, current_innings: currentInnings });
    this.io.emit("scoreboard", { match_id: matchId, scoreboard, current_innings: currentInnings });
    if (inningsSwitched) {
      console.log(`[simulator] innings switched to ${currentInnings} (seq ${ball.seq})`);
      this.io.emit("innings_switch", {
        match_id: matchId,
        previous_innings: ball.innings,
        current_innings: currentInnings,
        scoreboard,
      });
    }
    console.log(
      `[simulator] seq ${ball.seq} | inn ${ball.innings} | ${ball.over_number}.${ball.ball_number} | ` +
      `${ball.event_type} (${ball.runs}+${ball.extras} runs${ball.wickets ? `, ${ball.wickets} wkt` : ""}` +
      `${ball.is_legal ? "" : ", illegal"})`
    );
  }
}

function selectPlayers(
  match: MatchRow,
  ball: BallDraft,
  wickets: number,
  overNumber: number,
  rng: Rng
): { batsman: string; bowler: string } {
  const battingTeam = match.current_innings % 2 === 1 ? match.team2 : match.team1;
  const bowlingTeam = match.current_innings % 2 === 1 ? match.team1 : match.team2;
  const batting = SQUADS[battingTeam] ?? FALLBACK_SQUAD;
  const bowling = SQUADS[bowlingTeam] ?? FALLBACK_SQUAD;
  return {
    batsman: pickPlayer(batting.batting, wickets, rng),
    bowler: pickPlayer(bowling.bowling, overNumber, rng),
  };
}

let activeSimulator: BallSimulator | null = null;
let lastSimulatorIo: Server | null = null;
let lastSimulatorOptions: SimulatorOptions = {};

/** Idempotent process-wide singleton: repeated calls never start a second simulator. */
export function startDemoSimulator(io: Server, options: SimulatorOptions = {}): BallSimulator {
  lastSimulatorIo = io;
  lastSimulatorOptions = options;
  if (activeSimulator?.isRunning) {
    console.warn("[simulator] already running in this process; ignoring duplicate start");
    return activeSimulator;
  }
  activeSimulator = new BallSimulator(io, options);
  activeSimulator.start();
  return activeSimulator;
}

/** Restarts using the last known IO/options (safe after an admin stop). */
export function restartDemoSimulator(): BallSimulator | null {
  if (activeSimulator?.isRunning) return activeSimulator;
  if (!lastSimulatorIo) return null;
  activeSimulator = new BallSimulator(lastSimulatorIo, lastSimulatorOptions);
  activeSimulator.start();
  return activeSimulator;
}

export function isDemoSimulatorRunning(): boolean {
  return activeSimulator?.isRunning ?? false;
}

export function stopDemoSimulator(): void {
  activeSimulator?.stop();
}

