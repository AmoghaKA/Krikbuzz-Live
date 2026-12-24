"use client";

import { useEffect, useState } from "react";
import { matchesApi } from "@/lib/api";
import type { BallRecord } from "@/lib/api-types";
import { deriveMatchView } from "@/lib/stats";
import type { Match } from "@/lib/demo-data";

interface PreviewData {
  match: Match;
  lastBall: BallRecord | null;
}

function ballLabel(ball: BallRecord): string {
  if (ball.wickets > 0) return "W";
  if (ball.event_type === "wide") return "WD";
  if (ball.event_type === "no_ball") return "NB";
  return String(ball.runs + ball.extras);
}

export function LandingPreview() {
  const [data, setData] = useState<PreviewData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    (async () => {
      try {
        const list = await matchesApi.list({ signal: abort.signal });
        const apiMatch = list.matches[0];
        if (!apiMatch) throw new Error("No matches");
        let latestSeq = 0;
        try {
          const commentary = await matchesApi.commentary(apiMatch.id, { limit: 1 }, { signal: abort.signal });
          latestSeq = commentary.commentary.at(-1)?.seq ?? 0;
        } catch {
          // Last ball lookup is optional for the landing preview.
        }
        const balls = await matchesApi.balls(
          apiMatch.id,
          latestSeq > 0 ? { since: Math.max(0, latestSeq - 2), limit: 5 } : { limit: 5 },
          { signal: abort.signal }
        );
        if (!active) return;
        setData({
          match: deriveMatchView(apiMatch, apiMatch.scoreboard),
          lastBall: balls.balls.at(-1) ?? null,
        });
      } catch {
        if (active && !abort.signal.aborted) setError(true);
      }
    })();
    return () => {
      active = false;
      abort.abort();
    };
  }, []);

  const match = data?.match;
  const lastBall = data?.lastBall;
  const battingTeam = match ? (match.battingTeam === "A" ? match.teamA : match.teamB) : null;
  const bowlingTeam = match ? (match.battingTeam === "A" ? match.teamB : match.teamA) : null;

  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <div className="absolute -inset-1 rounded-3xl bg-gradient-to-br from-primary/20 via-transparent to-pitch/10 blur-xl" />
      <div className="relative rounded-2xl border border-border/80 bg-card/90 p-5 shadow-2xl shadow-black/30 backdrop-blur">
        <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              Live Match
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {match ? `${match.teamA.name} vs ${match.teamB.name}` : "Loading live match…"}
            </p>
            <p className="text-sm text-muted-foreground">
              {match ? match.tournament : "Connecting to the match database"}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-red-400" />
            </span>
            LIVE
          </div>
        </div>

        {error ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Live match data is currently unavailable. Please try again shortly.
          </p>
        ) : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {battingTeam?.short ?? "—"}
                  </p>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">BATTING</span>
                </div>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {battingTeam?.runs ?? 0}
                  <span className="text-muted-foreground">/{battingTeam?.wickets ?? 0}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {battingTeam?.overs ?? "0.0"} overs · RR {battingTeam?.runRate ?? "0.00"}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {bowlingTeam?.short ?? "—"}
                  </p>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">BOWLING</span>
                </div>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {bowlingTeam?.runs ?? 0}
                  <span className="text-muted-foreground">/{bowlingTeam?.wickets ?? 0}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bowlingTeam?.overs ?? "0.0"} overs · RR {bowlingTeam?.runRate ?? "0.00"}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border/70 bg-background/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Last ball</p>
                <span className="font-mono text-xs text-muted-foreground">
                  {lastBall ? `seq #${lastBall.seq}` : "—"}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {lastBall ? ballLabel(lastBall) : "•"}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {lastBall ? `${lastBall.batsman} · ${lastBall.bowler}` : "Waiting for the next delivery"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {lastBall
                      ? `Innings ${lastBall.innings} · ${lastBall.over_number}.${lastBall.ball_number} ov`
                      : "Scores stream directly from PostgreSQL"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-4 border-t border-border/70 pt-4">
              <p className="truncate text-xs text-muted-foreground">{match?.need ?? "Loading match situation"}</p>
              <p className="shrink-0 text-xs text-muted-foreground">Live database feed</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
