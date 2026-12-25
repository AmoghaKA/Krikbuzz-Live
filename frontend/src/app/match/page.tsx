"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { HeroLive } from "@/components/match/hero-live";
import { Scorecard } from "@/components/match/scorecard";
import { BattingStats } from "@/components/match/batting-stats";
import { BowlingStats } from "@/components/match/bowling-stats";
import { LiveCommentary } from "@/components/match/live-commentary";
import { Predictions } from "@/components/match/predictions";
import { LeaderboardPreview } from "@/components/social/leaderboard-preview";
import { FanChatPreview } from "@/components/social/fan-chat-preview";
import { AiAssistant } from "@/components/social/ai-assistant";
import { ProfilePreview } from "@/components/social/profile-preview";
import { matchesApi } from "@/lib/api";
import type {
  AuthUser,
  LeaderboardRow,
  PredictionBucket,
  PredictionRecord,
  PredictionSummary,
} from "@/lib/api-types";
import { subscribeAuth } from "@/lib/auth";
import { aiPrompts, type Match } from "@/lib/demo-data";
import { useLiveMatch, type ConnectionState } from "@/lib/use-live-match";

const MATCH_ID = "demo";

const CONNECTION_TEXT: Record<ConnectionState, string> = {
  connecting: "Connecting",
  live: "Live sync",
  reconnecting: "Reconnecting",
  offline: "Offline",
};

const LOADING_MATCH: Match = {
  id: MATCH_ID,
  tournament: "Loading live matchâ€¦",
  venue: "Live match database",
  status: "live",
  statusText: "Loadingâ€¦",
  teamA: { name: "Team 1", short: "T1", flag: "1", runs: 0, wickets: 0, overs: "0.0", runRate: "0.00" },
  teamB: { name: "Team 2", short: "T2", flag: "2", runs: 0, wickets: 0, overs: "0.0", runRate: "0.00" },
  toss: "",
  need: "Fetching the latest score",
  battingTeam: "A",
};

export default function MatchPage() {
  const live = useLiveMatch(MATCH_ID);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [predictionSummary, setPredictionSummary] = useState<PredictionSummary | null>(null);
  const [predictionsLoading, setPredictionsLoading] = useState(false);
  const [predictionsError, setPredictionsError] = useState<string | null>(null);

  useEffect(() => subscribeAuth(setUser), []);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const data = await matchesApi.leaderboard(MATCH_ID);
      setLeaderboard(data.leaderboard);
      setLeaderboardError(null);
    } catch (err) {
      setLeaderboardError(err instanceof Error ? err.message : "Could not load leaderboard.");
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const loadPredictions = useCallback(async () => {
    if (!user) {
      setPredictions([]);
      setPredictionSummary(null);
      return;
    }
    setPredictionsLoading(true);
    try {
      const data = await matchesApi.predictions(MATCH_ID);
      setPredictions(data.predictions);
      setPredictionSummary(data.summary);
      setPredictionsError(null);
    } catch (err) {
      setPredictionsError(err instanceof Error ? err.message : "Could not load predictions.");
    } finally {
      setPredictionsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    void loadPredictions();
  }, [loadPredictions]);

  const current = live.scoreboard?.current ?? null;
  const nextTarget = useMemo(() => {
    if (!current || live.match?.status !== "live") return null;
    // Backend over_number is 0-based and closes an over as soon as any ball
    // (including illegal deliveries) exists for it. The first unstarted over
    // is therefore one past the last delivery in the current innings.
    const lastCurrentBall = [...live.recentBalls]
      .reverse()
      .find((b) => b.innings === current.innings);
    const over = lastCurrentBall
      ? lastCurrentBall.over_number + 1
      : Math.floor(current.legal_balls / 6);
    if (over >= 20) return null;
    return { innings: current.innings, over };
  }, [current, live.recentBalls, live.match?.status]);

  const predictionInsights = useMemo(() => {
    const lastOverNumber = current
      ? Math.floor(Math.max(0, current.legal_balls - 1) / 6)
      : null;
    const lastOverRuns = live.recentBalls
      .filter(
        (b) =>
          b.innings === current?.innings &&
          lastOverNumber !== null &&
          b.over_number === lastOverNumber
      )
      .reduce((sum, b) => sum + b.runs + b.extras, 0);

    return [
      { label: "Current RR", value: live.heroStats?.currentRunRate ?? "â€”" },
      { label: "Current over", value: lastOverNumber !== null ? `${lastOverRuns} runs` : "â€”" },
      { label: "Last ball", value: live.lastBall ? `${live.lastBall.runs + live.lastBall.extras} runs` : "â€”" },
    ];
  }, [current, live.heroStats?.currentRunRate, live.lastBall, live.recentBalls]);

  async function handlePredict(bucket: PredictionBucket) {
    if (!nextTarget) throw new Error("Prediction window is closed.");
    await matchesApi.createPrediction(MATCH_ID, {
      innings: nextTarget.innings,
      over: nextTarget.over,
      bucket,
    });
    await Promise.all([loadPredictions(), loadLeaderboard()]);
  }

  const battingSubtitle = current
    ? `${current.batting_team} innings #${current.innings}`
    : "Current innings";
  const bowlingSubtitle = current
    ? `${current.bowling_team} bowling figures`
    : "Current spell";
  const userRank = user
    ? (leaderboard.find((entry) => entry.user_id === user.id)?.rank ?? null)
    : null;

  return (
    <div id="home" className="min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroLive match={live.match ?? LOADING_MATCH} heroStats={live.heroStats} connection={live.connection} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              Match Centre
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Live score &amp; insights
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Follow every run, wicket, and turning point in real time.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={
                live.connection === "live"
                  ? "inline-block size-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.15)]"
                  : "inline-block size-2 rounded-full bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.15)]"
              }
            />
            {CONNECTION_TEXT[live.connection]}
            {live.lastSeq > 0 ? ` Â· seq #${live.lastSeq}` : ""}
          </div>
        </div>

        {live.error && (
          <div className="mb-6 rounded-2xl border border-destructive/20 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {live.error}
            <button
              type="button"
              onClick={live.refresh}
              className="ml-3 font-medium text-primary underline underline-offset-4"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section id="match" aria-label="Live scorecard" className="scroll-mt-20">
              <Scorecard
                match={live.match ?? LOADING_MATCH}
                heroStats={live.heroStats}
                connection={live.connection}
                isLoading={live.isLoading && !live.match}
              />
            </section>

            <section aria-label="Player statistics" className="grid gap-6 xl:grid-cols-2">
              <BattingStats
                batters={live.batters}
                subtitle={battingSubtitle}
                isLoading={live.isLoading && !live.match}
              />
              <BowlingStats
                bowlers={live.bowlers}
                subtitle={bowlingSubtitle}
                isLoading={live.isLoading && !live.match}
              />
            </section>

            <section id="commentary" aria-label="Ball by ball commentary" className="scroll-mt-20">
              <LiveCommentary matchId={MATCH_ID} />
            </section>

            <section id="predictions" aria-label="Match predictions" className="scroll-mt-20">
              <Predictions
                summary={predictionSummary}
                predictions={predictions}
                insights={predictionInsights}
                nextTarget={nextTarget}
                user={user}
                canPredict={Boolean(nextTarget)}
                isLoading={predictionsLoading}
                error={predictionsError}
                onPredict={handlePredict}
              />
            </section>
          </div>

          <div className="space-y-6">
            <section id="leaderboard" aria-label="Leaderboard preview" className="scroll-mt-20">
              <LeaderboardPreview
                entries={leaderboard}
                isLoading={leaderboardLoading}
                error={leaderboardError}
              />
            </section>

            <section aria-label="Fan chat">
              <FanChatPreview matchId={MATCH_ID} />
            </section>

            <section aria-label="AI match assistant">
              <AiAssistant prompts={aiPrompts} matchId={MATCH_ID} />
            </section>

            <section id="profile" aria-label="Profile preview" className="scroll-mt-20">
              <ProfilePreview
                user={user}
                summary={predictionSummary}
                rank={userRank}
                isLoading={predictionsLoading}
              />
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-violet-100/70 bg-white/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-2xl bg-violet-100 text-primary ring-1 ring-violet-200">
              <span className="text-sm font-bold">K</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Krikbuzz <span className="text-primary">Live</span>
              </p>
              <p className="text-xs text-muted-foreground">Real-time cricket match centre</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <a href="/match#home" className="hover:text-foreground transition-colors">Overview</a>
            <a href="/match#match" className="hover:text-foreground transition-colors">Live Match</a>
            <a href="/match#leaderboard" className="hover:text-foreground transition-colors">Leaderboard</a>
            <a href="/match#profile" className="hover:text-foreground transition-colors">Profile</a>
          </div>
          <p className="text-xs text-muted-foreground">Â© 2026 Krikbuzz Live. Live database data.</p>
        </div>
      </footer>
    </div>
  );
}


