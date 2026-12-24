"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { io, type Socket } from "socket.io-client";
import { Send, MessageCircle, Users, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { API_BASE_URL, SOCKET_URL } from "@/lib/config";
import { getAccessToken, getStoredAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export interface LiveChatMessage {
  id: string;
  match_id: string;
  user_id: string;
  username: string;
  text: string;
  created_at: string;
}

interface FanChatPreviewProps {
  matchId?: string;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function FanChatPreview({ matchId = "demo" }: FanChatPreviewProps) {
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Read browser-only auth session after mount to avoid hydration mismatches.
  useEffect(() => {
    const sync = () => {
      const auth = getStoredAuth();
      setCurrentUserId(auth?.user?.id ?? null);
      setIsSignedIn(Boolean(auth));
    };
    sync();
    window.addEventListener("storage", sync);
    const { data: { subscription } } = supabase
      ? supabase.auth.onAuthStateChange(sync)
      : { data: { subscription: null } };
    return () => {
      window.removeEventListener("storage", sync);
      subscription?.unsubscribe();
    };
  }, []);

  // Load recent chat history from PostgreSQL.
  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/matches/${encodeURIComponent(matchId)}/chat?limit=100`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load chat"))))
      .then((data: { messages?: LiveChatMessage[] }) => {
        if (active && Array.isArray(data.messages)) setMessages(data.messages);
      })
      .catch(() => {
        if (active) setError("Could not load chat history.");
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  // Realtime broadcasts via Socket.IO match room.
  useEffect(() => {
    const socket: Socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("chat:join", { matchId });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("chat:message", (message: LiveChatMessage) => {
      setMessages((prev) =>
        prev.some((m) => m.id === message.id) ? prev : [...prev, message]
      );
    });
    socket.on("chat:error", (payload: { error?: string }) => {
      setError(payload.error ?? "Chat connection error");
    });
    return () => {
      socket.emit("chat:leave", { matchId });
      socket.disconnect();
    };
  }, [matchId]);

  // Automatic scrolling to the latest message within the chat container.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text || sending) return;

    const token = await getAccessToken();
    if (!token) {
      setError("Sign in to join the live conversation.");
      return;
    }

    setError(null);
    setSending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/matches/${encodeURIComponent(matchId)}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json().catch(() => null)) as
        | { message?: LiveChatMessage; error?: string }
        | null;
      if (!res.ok) {
        setError(data?.error ?? "Unable to send message.");
        return;
      }
      if (data?.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]
        );
      }
      setValue("");
    } catch {
      setError("Could not reach the server. Make sure the backend is running.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="flex h-full flex-col border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="size-4 text-primary" />
              Fan chat
            </CardTitle>
            <CardDescription className="mt-1">Live match reactions</CardDescription>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-xs text-muted-foreground">
            {connected ? (
              <span className="size-2 rounded-full bg-primary" />
            ) : (
              <Users className="size-3.5 text-muted-foreground" />
            )}
            <span>{connected ? "Live" : "Connecting"}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <div ref={scrollRef} className="max-h-[340px] flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium text-foreground">No messages yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Be the first to react to the action.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = Boolean(currentUserId && msg.user_id === currentUserId);
              return (
                <div key={msg.id} className="flex gap-3">
                  <div
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      isOwn
                        ? "bg-primary text-primary-foreground"
                        : "border border-border/80 bg-secondary text-foreground"
                    )}
                  >
                    {msg.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-foreground">{msg.username}</span>
                      <time className="text-[11px] text-muted-foreground" dateTime={msg.created_at}>
                        {formatTime(msg.created_at)}
                      </time>
                    </div>
                    <p className="mt-0.5 break-words text-sm leading-6 text-muted-foreground">{msg.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSend} className="border-t border-border/60 p-4">
          {error && (
            <p className="mb-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="chat-message" className="sr-only">
              Type a message
            </label>
            <input
              id="chat-message"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={isSignedIn ? "Share your reaction..." : "Sign in to chat..."}
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
              maxLength={240}
            />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!value.trim() || sending}>
              {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {isSignedIn ? (
              "Max 5 messages per 10 seconds · Moderated before posting"
            ) : (
              <>
                <Link href="/sign-in" className="text-primary hover:underline underline-offset-4">
                  Sign in
                </Link>{" "}
                to join the live conversation.
              </>
            )}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
