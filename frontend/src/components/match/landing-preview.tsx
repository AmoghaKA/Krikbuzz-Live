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
      <div className="absolute -inset-2 rounded-[2rem] bg-gradient-to-br from-violet-200/40 via-white to-orange-100/50 blur-xl" />
      <div className="relative rounded-[1.75rem] border border-violet-100 bg-white/90 p-5 shadow-2xl shadow-violet-100/50 backdrop-blur">
        <div className="flex items-center justify-between gap-4 border-b border-violet-100 pb-4">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">
              Live Match
            </p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {match ? `${match.teamA.name} vs ${match.teamB.name}` : "Loading live match..."}
            </p>
            <p className="text-sm text-muted-foreground">
              {match ? match.tournament : "Connecting to the match database"}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-primary shadow-sm">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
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
              <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-muted-foreground">
                    {battingTeam?.short ?? "--"}
                  </p>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">BATTING</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
                  {battingTeam?.runs ?? 0}
                  <span className="text-muted-foreground">/{battingTeam?.wickets ?? 0}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {battingTeam?.overs ?? "0.0"} overs · RR {battingTeam?.runRate ?? "0.00"}
                </p>
              </div>
              <div className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-muted-foreground">
                    {bowlingTeam?.short ?? "--"}
                  </p>
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-600">BOWLING</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
                  {bowlingTeam?.runs ?? 0}
                  <span className="text-muted-foreground">/{bowlingTeam?.wickets ?? 0}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bowlingTeam?.overs ?? "0.0"} overs · RR {bowlingTeam?.runRate ?? "0.00"}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Last ball</p>
                <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs text-muted-foreground ring-1 ring-border/70">
                  {lastBall ? `seq #${lastBall.seq}` : "--"}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-[#9a8cff] to-[#ffb088] text-sm font-bold text-white shadow-md shadow-violet-200/70">
                  {lastBall ? ballLabel(lastBall) : "•"}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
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

            <div className="mt-4 flex items-center justify-between gap-4 border-t border-violet-100 pt-4">
              <p className="truncate text-xs font-medium text-muted-foreground">{match?.need ?? "Loading match situation"}</p>
              <p className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 ring-1 ring-emerald-100">Live database feed</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


