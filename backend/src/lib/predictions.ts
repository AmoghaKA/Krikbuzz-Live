import type { Pool, PoolClient } from "pg";

export const PREDICTION_BUCKETS = ["0-5", "6-10", "11+"] as const;
export type PredictionBucket = (typeof PREDICTION_BUCKETS)[number];
export type PredictionStatus = "pending" | "scored";

export interface Prediction {
  id: string;
  match_id: string;
  user_id: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number;
  status: PredictionStatus;
  actual_runs: number | null;
  scored_at: Date | string | null;
  created_at: Date | string;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  total_points: number;
  correct_predictions: number;
  total_predictions: number;
}

const BUCKET_INDEX: Record<PredictionBucket, number> = {
  "0-5": 0,
  "6-10": 1,
  "11+": 2,
};

export function isPredictionBucket(value: unknown): value is PredictionBucket {
  return typeof value === "string" && (PREDICTION_BUCKETS as readonly string[]).includes(value);
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function pointsForPrediction(predicted: PredictionBucket, actualRuns: number): number {
  const actual = bucketForRuns(actualRuns);
  if (predicted === actual) return 10;
  const distance = Math.abs(BUCKET_INDEX[predicted] - BUCKET_INDEX[actual]);
  return distance === 1 ? 3 : 0;
}

type Db = Pool | PoolClient;

/**
 * Score all pending predictions for a match whose target over has finished.
 * An over is finished when:
 * - 6 legal deliveries have been bowled in that (innings, over), OR
 * - the innings is no longer the active innings (match moved on / ended mid-over), OR
 * - the match is completed/abandoned.
 *
 * Runs are computed as sum(runs + extras) for the over (total team runs).
 * Safe to call repeatedly; only pending rows are updated.
 */
export async function scorePendingPredictionsForMatch(db: Db, matchId: string): Promise<number> {
  const result = await db.query(
    `
    with finished as (
      select
        p.id,
        coalesce((
          select sum(b.runs + b.extras)::int
          from public.balls b
          where b.match_id = p.match_id
            and b.innings = p.innings
            and b.over_number = p.over
        ), 0) as actual_runs
      from public.predictions p
      join public.matches m on m.id = p.match_id
      where p.match_id = $1
        and p.status = 'pending'
        and exists (
          select 1
          from public.balls b
          where b.match_id = p.match_id
            and b.innings = p.innings
            and b.over_number = p.over
        )
        and (
          (
            select count(*) filter (where b.is_legal)
            from public.balls b
            where b.match_id = p.match_id
              and b.innings = p.innings
              and b.over_number = p.over
          ) >= 6
          or p.innings < m.current_innings
          or m.status in ('completed', 'abandoned')
        )
    ),
    scored as (
      select
        f.id,
        f.actual_runs,
        case
          when p.bucket = case
            when f.actual_runs <= 5 then '0-5'
            when f.actual_runs <= 10 then '6-10'
            else '11+'
          end then 10
          when abs(
            case p.bucket when '0-5' then 0 when '6-10' then 1 else 2 end
            -
            case
              when f.actual_runs <= 5 then 0
              when f.actual_runs <= 10 then 1
              else 2
            end
          ) = 1 then 3
          else 0
        end as points
      from finished f
      join public.predictions p on p.id = f.id
    )
    update public.predictions p
    set
      status = 'scored',
      actual_runs = s.actual_runs,
      points = s.points,
      scored_at = now()
    from scored s
    where p.id = s.id
      and p.status = 'pending'
    `,
    [matchId]
  );

  return result.rowCount ?? 0;
}
