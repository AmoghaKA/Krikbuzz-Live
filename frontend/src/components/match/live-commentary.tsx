"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { Commentary } from "@/components/match/commentary";
import { matchesApi } from "@/lib/api";
import type { BallRecord, CommentaryEntry } from "@/lib/api-types";
import { SOCKET_URL } from "@/lib/config";
import type { CommentaryBall } from "@/lib/demo-data";

function toCommentaryBall(entry: CommentaryEntry, ball: BallRecord): CommentaryBall {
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
  const [entries, setEntries] = useState<CommentaryEntry[]>([]);
  const [ballsById, setBallsById] = useState<Record<string, BallRecord>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ballFetchRef = useRef<Set<string>>(new Set());
  const ballsByIdRef = useRef<Record<string, BallRecord>>({});

  useEffect(() => {
    ballsByIdRef.current = ballsById;
  }, [ballsById]);

  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    setIsLoading(true);

    (async () => {
      try {
        const commentaryData = await matchesApi.commentary(matchId, { limit: 30 }, { signal: abort.signal });
        const loaded = commentaryData.commentary ?? [];
        const latestSeq = loaded.at(-1)?.seq ?? 0;
        // Commentary entries reference the most recent deliveries: fetch the
        // matching balls by sequence, not the first N balls of the match.
        const ballsData = await matchesApi.balls(
          matchId,
          latestSeq > 0 ? { since: Math.max(0, latestSeq - 40), limit: 100 } : { limit: 100 },
          { signal: abort.signal }
        );
        if (!active) return;
        setEntries(loaded);
        const map: Record<string, BallRecord> = {};
        for (const ball of ballsData.balls) map[ball.id] = ball;
        setBallsById(map);
        setError(null);
      } catch {
        if (active && !abort.signal.aborted) setError("Could not load commentary");
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
      abort.abort();
    };
  }, [matchId]);

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });

    const joinRoom = () => {
      socket.emit("chat:join", { matchId });
    };
    socket.on("connect", joinRoom);
    if (socket.connected) joinRoom();

    socket.on("ball", (payload: { match_id?: string; ball?: BallRecord }) => {
      if (payload.match_id !== matchId || !payload.ball) return;
      setBallsById((prev) => ({ ...prev, [payload.ball!.id]: payload.ball! }));
    });
    socket.on("commentary", (payload: unknown) => {
      const obj = payload as { match_id?: string; commentary?: CommentaryEntry } | CommentaryEntry | null;
      const entry =
        obj && typeof obj === "object" && "commentary" in obj && (obj as { commentary?: unknown }).commentary
          ? ((obj as { commentary: CommentaryEntry }).commentary)
          : (obj as CommentaryEntry | null);
      if (!entry || typeof entry !== "object" || !("ball_id" in entry) || !("seq" in entry)) return;
      const matchFromPayload =
        obj && typeof obj === "object" && "match_id" in obj ? (obj as { match_id?: string }).match_id : undefined;
      const entryMatchId = (entry as CommentaryEntry).match_id ?? matchFromPayload;
      if (entryMatchId && entryMatchId !== matchId) return;
      const normalized: CommentaryEntry = { ...(entry as CommentaryEntry), match_id: entryMatchId ?? (entry as CommentaryEntry).match_id };
      setEntries((prev) =>
        prev.some((e) => e.ball_id === normalized.ball_id) ? prev : [...prev, normalized].slice(-30)
      );
      // Ensure the ball record is available even if commentary arrives first.
      if (!ballsByIdRef.current[normalized.ball_id] && !ballFetchRef.current.has(normalized.ball_id)) {
        ballFetchRef.current.add(normalized.ball_id);
        void matchesApi
          .balls(matchId, { since: Math.max(0, normalized.seq - 1), limit: 2 })
          .then((data) => {
            const ball = data.balls.find((b) => b.id === normalized.ball_id);
            if (ball) setBallsById((current) => ({ ...current, [ball.id]: ball }));
          })
          .catch(() => {
            ballFetchRef.current.delete(normalized.ball_id);
          });
      }
    });
    return () => {
      socket.emit("chat:leave", { matchId });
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

