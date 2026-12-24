/** UI shapes shared by presentational components; live values come from the API. */

export type MatchStatus = "live" | "upcoming" | "completed";

export interface Team {
  name: string;
  short: string;
  flag: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: string;
}

export interface Match {
  id: string;
  tournament: string;
  venue: string;
  status: MatchStatus;
  statusText: string;
  teamA: Team;
  teamB: Team;
  toss: string;
  need: string;
  battingTeam: "A" | "B";
}

export interface Batter {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: string;
  isOut: boolean;
  isStriker: boolean;
}

export interface Bowler {
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: string;
  isBowling: boolean;
}

export interface CommentaryBall {
  id: string;
  over: string;
  ballLabel: string;
  runs: number | "W" | "4" | "6" | "WD" | "NB";
  text: string;
  kind: "normal" | "boundary" | "six" | "wicket" | "extra";
  batsman: string;
  bowler: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  points: number;
  accuracy: string;
  avatar: string;
  trend: "up" | "down" | "same";
}

export interface AiPrompt {
  id: string;
  label: string;
  question: string;
}

export const aiPrompts: AiPrompt[] = [
  { id: "p1", label: "Top scorer", question: "Who is the top scorer?" },
  { id: "p2", label: "Total runs", question: "What are the total runs?" },
  { id: "p3", label: "Run rate", question: "What is the current run rate?" },
  { id: "p4", label: "Wickets", question: "How many total wickets have fallen?" },
  { id: "p5", label: "Team scores", question: "What are the team scores?" },
  { id: "p6", label: "Recent deliveries", question: "Show me the recent deliveries" },
];
