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

export interface Prediction {
  team: string;
  winProbability: number;
  color: "lime" | "blue";
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  points: number;
  accuracy: string;
  avatar: string;
  trend: "up" | "down" | "same";
}

export interface ChatMessage {
  id: string;
  user: string;
  avatar: string;
  message: string;
  time: string;
  badge?: "top" | "mod";
}

export interface AiPrompt {
  id: string;
  label: string;
  question: string;
}

export const liveMatch: Match = {
  id: "m1",
  tournament: "ICC T20 World Cup 2026 • Group A",
  venue: "Wankhede Stadium, Mumbai",
  status: "live",
  statusText: "2nd Innings • Live",
  teamA: {
    name: "India",
    short: "IND",
    flag: "🇮🇳",
    runs: 186,
    wickets: 4,
    overs: "18.3",
    runRate: "10.05",
  },
  teamB: {
    name: "Australia",
    short: "AUS",
    flag: "🇦🇺",
    runs: 192,
    wickets: 7,
    overs: "20.0",
    runRate: "9.60",
  },
  toss: "Australia won the toss and chose to bat",
  need: "India need 7 runs in 9 balls",
  battingTeam: "A",
};

export const battingStats: Batter[] = [
  { name: "Virat Kohli", runs: 72, balls: 44, fours: 6, sixes: 2, strikeRate: "163.64", isOut: false, isStriker: true },
  { name: "Rishabh Pant", runs: 34, balls: 18, fours: 3, sixes: 2, strikeRate: "188.89", isOut: false, isStriker: false },
  { name: "Rohit Sharma", runs: 41, balls: 28, fours: 5, sixes: 1, strikeRate: "146.43", isOut: true, isStriker: false },
  { name: "Suryakumar Yadav", runs: 18, balls: 12, fours: 1, sixes: 1, strikeRate: "150.00", isOut: true, isStriker: false },
  { name: "Hardik Pandya", runs: 9, balls: 7, fours: 1, sixes: 0, strikeRate: "128.57", isOut: true, isStriker: false },
];

export const bowlingStats: Bowler[] = [
  { name: "Mitchell Starc", overs: "3.3", maidens: 0, runs: 38, wickets: 1, economy: "10.86", isBowling: true },
  { name: "Pat Cummins", overs: "4.0", maidens: 0, runs: 32, wickets: 2, economy: "8.00", isBowling: false },
  { name: "Adam Zampa", overs: "4.0", maidens: 0, runs: 29, wickets: 1, economy: "7.25", isBowling: false },
  { name: "Josh Hazlewood", overs: "4.0", maidens: 0, runs: 41, wickets: 0, economy: "10.25", isBowling: false },
  { name: "Glenn Maxwell", overs: "3.0", maidens: 0, runs: 36, wickets: 0, economy: "12.00", isBowling: false },
];

export const commentary: CommentaryBall[] = [
  { id: "c1", over: "18.3", ballLabel: "18.3", runs: 4, kind: "boundary", batsman: "Virat Kohli", bowler: "Mitchell Starc", text: "Width on offer and Kohli pounces! Crunched through point, races away to the boundary. The crowd erupts." },
  { id: "c2", over: "18.2", ballLabel: "18.2", runs: 1, kind: "normal", batsman: "Rishabh Pant", bowler: "Mitchell Starc", text: "Full on middle, clipped to deep mid-wicket for a single. Kohli back on strike." },
  { id: "c3", over: "18.1", ballLabel: "18.1", runs: 6, kind: "six", batsman: "Rishabh Pant", bowler: "Mitchell Starc", text: "BANG! Pant shuffles across and scoops it over fine leg. Flat six, pure audacity under pressure." },
  { id: "c4", over: "17.6", ballLabel: "17.6", runs: 1, kind: "normal", batsman: "Rishabh Pant", bowler: "Pat Cummins", text: "Yorker-length, dug out to long-on. Just a single to end a tight over." },
  { id: "c5", over: "17.5", ballLabel: "17.5", runs: 0, kind: "normal", batsman: "Rishabh Pant", bowler: "Pat Cummins", text: "Dot ball. Slower bouncer, Pant swings and misses. Pressure building." },
  { id: "c6", over: "17.4", ballLabel: "17.4", runs: "W", kind: "wicket", batsman: "Hardik Pandya", bowler: "Pat Cummins", text: "OUT! Caught at long-off. Hardik goes for the big hit but doesn't get the elevation. Cummins strikes at a crucial moment." },
  { id: "c7", over: "17.3", ballLabel: "17.3", runs: 2, kind: "normal", batsman: "Hardik Pandya", bowler: "Pat Cummins", text: "Driven wide of cover, excellent running brings them back for two." },
  { id: "c8", over: "17.2", ballLabel: "17.2", runs: 4, kind: "boundary", batsman: "Hardik Pandya", bowler: "Pat Cummins", text: "Smashed! Short and wide, Hardik cuts hard past backward point for four." },
];

export const predictions: Prediction[] = [
  { team: "India", winProbability: 68, color: "lime" },
  { team: "Australia", winProbability: 32, color: "blue" },
];

export const predictionInsights = [
  { label: "Projected score", value: "196/5" },
  { label: "Win predictor", value: "IND favored" },
  { label: "Momentum", value: "India ↑" },
];

export const leaderboard: LeaderboardEntry[] = [
  { rank: 1, name: "CricketGuru", points: 2840, accuracy: "78%", avatar: "CG", trend: "same" },
  { rank: 2, name: "SixSense", points: 2715, accuracy: "74%", avatar: "SS", trend: "up" },
  { rank: 3, name: "YorkerKing", points: 2590, accuracy: "71%", avatar: "YK", trend: "up" },
  { rank: 4, name: "StatsMaster", points: 2440, accuracy: "69%", avatar: "SM", trend: "down" },
  { rank: 5, name: "ChaseQueen", points: 2380, accuracy: "67%", avatar: "CQ", trend: "same" },
];

export const chatMessages: ChatMessage[] = [
  { id: "m1", user: "Aarav", avatar: "A", message: "Kohli is in god mode tonight! 🔥", time: "Just now", badge: "top" },
  { id: "m2", user: "Mia", avatar: "M", message: "That Pant scoop was insane. Nerves of steel.", time: "1m ago" },
  { id: "m3", user: "Liam", avatar: "L", message: "Starc needs a yorker here. Anything full is going.", time: "2m ago" },
  { id: "m4", user: "Zara", avatar: "Z", message: "IND need 7 off 9. Easy if they don't panic.", time: "2m ago", badge: "mod" },
  { id: "m5", user: "Noah", avatar: "N", message: "Cummins over was huge. Game still on!", time: "3m ago" },
];

export const aiPrompts: AiPrompt[] = [
  { id: "p1", label: "Win chance", question: "What's India's win probability right now?" },
  { id: "p2", label: "Key matchup", question: "How has Kohli performed against Starc in T20s?" },
  { id: "p3", label: "Best strategy", question: "What should Australia do in the last 2 overs?" },
];

export const aiSampleResponse = {
  question: "What's India's win probability right now?",
  answer:
    "India are in control at 186/4 chasing 193. With 7 needed off 9 balls and Kohli (72* off 44) set at the crease, the model gives India a 68% win probability. Australia's best chance is a wicket in the next 2 balls to expose the lower middle order.",
  bullets: [
    "Required rate: 4.67 rpo vs current rate: 10.05 rpo",
    "Kohli's death-overs SR this tournament: 171.4",
    "Starc has conceded 38 in 3.3 overs tonight",
  ],
};
