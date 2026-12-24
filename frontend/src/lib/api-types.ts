/** Wire DTOs matching the Express backend responses. */

export type Role = "fan" | "scorer" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthSession {
  token: string;
  refresh_token?: string;
  user: AuthUser;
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

export interface ApiMatch {
  id: string;
  db_id: string;
  team1: string;
  team2: string;
  status: string;
  current_innings: number;
  created_at: string;
  scoreboard: Scoreboard;
  balls_url: string;
}

export interface BallRecord {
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
  created_at: string;
}

export interface BallMessage {
  type: "ball";
  seq: number;
  ball: BallRecord;
}

export interface CommentaryEntry {
  ball_id: string;
  match_id?: string;
  seq: number;
  text: string;
  source: "gemini" | "fallback" | string;
  attempts: number;
  created_at?: string;
}

export type PredictionBucket = "0-5" | "6-10" | "11+";

export interface PredictionRecord {
  id: string;
  match_id: string;
  user_id: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number;
  status: "pending" | "scored";
  actual_runs: number | null;
  actual_bucket?: PredictionBucket | null;
  scored_at: string | null;
  created_at: string;
}

export interface PredictionSummary {
  total_predictions: number;
  scored_predictions: number;
  pending_predictions: number;
  total_points: number;
  correct_predictions: number;
}

export interface LeaderboardRow {
  rank: number;
  user_id: string;
  name: string;
  total_points: number;
  correct_predictions: number;
  total_predictions: number;
}

export interface ChatMessageRecord {
  id: string;
  match_id: string;
  user_id: string;
  username: string;
  text: string;
  created_at: string;
}
