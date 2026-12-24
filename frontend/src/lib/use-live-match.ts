"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildBallSocketUrl, matchesApi } from "./api";
import type { ApiMatch, BallMessage, BallRecord, Scoreboard } from "./api-types";
import type { Batter, Bowler, Match } from "./demo-data";
import {
  applyBallToScoreboard,
  buildScoreboardFromRecentBalls,
  deriveBattingStats,
  deriveBowlingStats,
  deriveHeroStats,
  deriveMatchView,
  type HeroStats,
} from "./stats";

export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";

interface Snapshot {
  apiMatch: ApiMatch | null;
  match: Match | null;
  heroStats: HeroStats | null;
  scoreboard: Scoreboard | null;
  batters: Batter[];
  bowlers: Bowler[];
  recentBalls: BallRecord[];
  lastBall: BallRecord | null;
  lastSeq: number;
}

export interface LiveMatchState extends Snapshot {
  connection: ConnectionState;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

const RECENT_WINDOW = 300;
const BALL_BUFFER_LIMIT = 400;
const MAX_BACKOFF_MS = 10_000;

function mergeBalls(existing: readonly BallRecord[], incoming: readonly BallRecord[]): BallRecord[] {
  const bySeq = new Map<number, BallRecord>();
  for (const ball of existing) bySeq.set(ball.seq, ball);
  for (const ball of incoming) bySeq.set(ball.seq, ball);
  return [...bySeq.values()]
    .sort((a, b) => a.seq - b.seq)
    .slice(-BALL_BUFFER_LIMIT);
}

/**
 * Loads match state from PostgreSQL via the REST API, then keeps it in sync
 * with the native /ws ball stream using sequence-based dedupe, gap recovery,
 * and exponential-backoff reconnection from the last processed sequence.
 */
export function useLiveMatch(matchId = "demo"): LiveMatchState {
  const [snapshot, setSnapshot] = useState<Snapshot>({
    apiMatch: null,
    match: null,
    heroStats: null,
    scoreboard: null,
    batters: [],
    bowlers: [],
    recentBalls: [],
    lastBall: null,
    lastSeq: 0,
  });
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((v) => v + 1), []);

  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;
    let healing = false;
    let lastSeq = 0;
    let apiMatch: ApiMatch | null = null;
    let scoreboard: Scoreboard | null = null;
    let balls: BallRecord[] = [];

    const publish = () => {
      if (disposed || !apiMatch || !scoreboard) return;
      const currentInnings = scoreboard.current?.innings ?? apiMatch.current_innings;
      setSnapshot({
        apiMatch,
        match: deriveMatchView(apiMatch, scoreboard),
        heroStats: deriveHeroStats(scoreboard),
        scoreboard,
        batters: deriveBattingStats(balls, currentInnings),
        bowlers: deriveBowlingStats(balls, currentInnings),
        recentBalls: balls,
        lastBall: balls.at(-1) ?? null,
        lastSeq,
      });
    };

    const ingestBalls = (incoming: BallRecord[]) => {
      if (disposed || incoming.length === 0 || !apiMatch || !scoreboard) return;
      const filtered = incoming
        .filter((b) => b.seq > lastSeq)
        .sort((a, b) => a.seq - b.seq);
      if (filtered.length === 0) return;

      balls = mergeBalls(balls, filtered);
      for (const ball of filtered) {
        scoreboard = applyBallToScoreboard(scoreboard, apiMatch, ball);
      }
      lastSeq = filtered[filtered.length - 1].seq;
      publish();
    };

    const healGap = async (fromSeq: number) => {
      if (healing || disposed) return;
      healing = true;
      let since = fromSeq;
      try {
        for (let attempt = 0; attempt < 4 && !disposed; attempt++) {
          const data = await matchesApi.balls(matchId, { since, limit: 200 }, { signal: abort.signal });
          if (data.balls.length === 0) break;
          ingestBalls(data.balls);
          since = data.balls[data.balls.length - 1].seq;
          if (data.balls.length < 200) break;
        }
      } catch {
        // The WebSocket replay will also fill the gap; reconnect if both fail.
      } finally {
        healing = false;
      }
    };

    const connect = (since: number) => {
      if (disposed) return;
      setConnection(retryCount > 0 ? "reconnecting" : "connecting");
      let socket: WebSocket;
      try {
        socket = new WebSocket(buildBallSocketUrl(matchId, since));
      } catch {
        setConnection("offline");
        return;
      }
      ws = socket;

      socket.onopen = () => {
        if (disposed) return;
        retryCount = 0;
        setConnection("live");
        setError(null);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (disposed) return;
        let payload: BallMessage | { type?: string; message?: string };
        try {
          payload = JSON.parse(event.data) as BallMessage;
        } catch {
          return;
        }
        if (payload.type === "error") {
          setError(payload.message ?? "Live stream error");
          return;
        }
        if (payload.type !== "ball") return;
        const { seq, ball } = payload as BallMessage;
        if (typeof seq !== "number" || !ball) return;
        if (seq <= lastSeq) return;
        if (seq > lastSeq + 1) void healGap(lastSeq);
        ingestBalls([ball]);
      };

      socket.onclose = () => {
        if (disposed) return;
        const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** retryCount);
        retryCount += 1;
        setConnection("reconnecting");
        reconnectTimer = setTimeout(() => connect(lastSeq), delay);
      };

      socket.onerror = () => {
        // onclose always follows and schedules the reconnect.
      };
    };

    const onOnline = () => {
      if (disposed || !apiMatch) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      retryCount = 0;
      if (ws && ws.readyState === WebSocket.OPEN) return;
      ws?.close();
      connect(lastSeq);
    };

    const load = async () => {
      setIsLoading(true);
      try {
        const matchesData = await matchesApi.list({ signal: abort.signal });
        const selected =
          matchesData.matches.find((m) => m.id === matchId) ?? matchesData.matches[0] ?? null;
        if (!selected) throw new Error("No matches available");
        if (disposed) return;
        apiMatch = selected;

        let anchorSeq = 0;
        try {
          const commentaryData = await matchesApi.commentary(
            matchId,
            { limit: 30 },
            { signal: abort.signal }
          );
          for (const entry of commentaryData.commentary) {
            if (entry.seq > anchorSeq) anchorSeq = entry.seq;
          }
        } catch {
          // Commentary may be empty on a fresh database; continue with ball data.
        }
        if (disposed) return;

        let loadedBalls: BallRecord[] = [];
        if (anchorSeq > 0) {
          const low = Math.max(0, anchorSeq - RECENT_WINDOW);
          const mid = Math.max(0, anchorSeq - 100);
          const [first, second] = await Promise.all([
            matchesApi.balls(matchId, { since: low, limit: 200 }, { signal: abort.signal }),
            matchesApi.balls(matchId, { since: mid, limit: 200 }, { signal: abort.signal }),
          ]);
          loadedBalls = mergeBalls([...first.balls, ...second.balls], []);
        } else {
          const first = await matchesApi.balls(matchId, { limit: 200 }, { signal: abort.signal });
          loadedBalls = first.balls;
        }
        if (disposed) return;

        balls = loadedBalls;
        lastSeq = loadedBalls.at(-1)?.seq ?? 0;
        scoreboard = buildScoreboardFromRecentBalls(apiMatch, balls);
        publish();
        setError(null);
        connect(lastSeq);
      } catch (err) {
        if (disposed || abort.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load live match data.");
        setConnection("offline");
      } finally {
        if (!disposed) setIsLoading(false);
      }
    };

    void load();
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      abort.abort();
      window.removeEventListener("online", onOnline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [matchId, refreshKey]);

  return { ...snapshot, connection, isLoading, error, refresh };
}
