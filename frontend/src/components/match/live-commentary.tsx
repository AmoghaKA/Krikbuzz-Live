"use client";

import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { Commentary } from "@/components/match/commentary";
import { API_BASE_URL, SOCKET_URL } from "@/lib/config";
import type { CommentaryBall } from "@/lib/demo-data";

interface LiveBall {
  id: string;
  seq: number;
  over_number: number;
  ball_number: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number;
  event_type: string;
}

interface LiveCommentaryEntry {
  ball_id: string;
  match_id: string;
  seq: number;
  text: string;
  source: "gemini" | "fallback";
  attempts: number;
}

function toCommentaryBall(entry: LiveCommentaryEntry, ball: LiveBall): CommentaryBall {
  const label = `${ball.over_number}.${ball.ball_number}`;
  const kind: CommentaryBall["kind"] =
    ball.wickets > 0
      ? "wicket"
      : ball.event_type === "six"
        ? "six"
        : ball.event_type === "boundary"
          ? "boundary"
          : ["wide", "no_ball", "bye", "leg_bye"].includes(ball.event_type)
            ? "extra"
            : "normal";

  const runsValue =
    ball.wickets > 0
      ? "W"
      : ball.event_type === "six"
        ? "6"
        : ball.event_type === "boundary"
          ? "4"
          : ball.event_type === "wide"
            ? "WD"
            : ball.event_type === "no_ball"
              ? "NB"
              : ball.runs + ball.extras;

  return {
    id: entry.ball_id,
    over: label,
    ballLabel: label,
    runs: runsValue,
    text: entry.text,
    kind,
    batsman: ball.batsman,
    bowler: ball.bowler,
  };
}

/** Streams the AI-generated one-line commentary produced by the backend worker. */
export function LiveCommentary({ matchId = "demo" }: { matchId?: string }) {
  const [entries, setEntries] = useState<LiveCommentaryEntry[]>([]);
  const [ballsById, setBallsById] = useState<Record<string, LiveBall>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const id = encodeURIComponent(matchId);
    Promise.all([
      fetch(`${API_BASE_URL}/api/matches/${id}/commentary?limit=30`),
      fetch(`${API_BASE_URL}/api/matches/${id}/balls?limit=30`),
    ])
      .then(async ([commentaryRes, ballsRes]) => {
        if (!commentaryRes.ok || !ballsRes.ok) throw new Error("Failed to load commentary");
        const [commentaryData, ballsData] = await Promise.all([
          commentaryRes.json() as Promise<{ commentary?: LiveCommentaryEntry[] }>,
          ballsRes.json() as Promise<{ balls?: LiveBall[] }>,
        ]);
        if (!active) return;
        setEntries(commentaryData.commentary ?? []);
        const map: Record<string, LiveBall> = {};
        for (const ball of ballsData.balls ?? []) map[ball.id] = ball;
        setBallsById(map);
        setError(null);
      })
      .catch(() => {
        if (active) setError("Could not load commentary");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    socket.on("ball", (payload: { match_id?: string; ball?: LiveBall }) => {
      if (payload.match_id !== matchId || !payload.ball) return;
      setBallsById((prev) => ({ ...prev, [payload.ball!.id]: payload.ball! }));
    });
    socket.on("commentary", (entry: LiveCommentaryEntry) => {
      if (entry.match_id !== matchId) return;
      setEntries((prev) =>
        prev.some((e) => e.ball_id === entry.ball_id) ? prev : [...prev, entry].slice(-30)
      );
    });
    return () => {
      socket.disconnect();
    };
  }, [matchId]);

  const items = useMemo(() =>
    [...entries]
      .filter((entry) => Boolean(ballsById[entry.ball_id]))
      .sort((a, b) => b.seq - a.seq)
      .map((entry) => toCommentaryBall(entry, ballsById[entry.ball_id])),
    [entries, ballsById]
  );

  return <Commentary balls={items} isLoading={isLoading} error={error} />;
}
