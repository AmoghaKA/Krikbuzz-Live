"use client";

import { useState } from "react";
import { Send, MessageCircle, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/demo-data";

export function FanChatPreview({ messages }: { messages: ChatMessage[] }) {
  const [value, setValue] = useState("");
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(messages);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text) return;
    setLocalMessages((prev) => [
      {
        id: `local-${Date.now()}`,
        user: "You",
        avatar: "Y",
        message: text,
        time: "Just now",
      },
      ...prev,
    ]);
    setValue("");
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
            <CardDescription className="mt-1">Match-day reactions, live</CardDescription>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-xs text-muted-foreground">
            <Users className="size-3.5 text-primary" />
            <span>2.4k online</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <div className="max-h-[340px] flex-1 space-y-4 overflow-y-auto p-5">
          {localMessages.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium text-foreground">No messages yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Be the first to react to the action.</p>
            </div>
          ) : (
            localMessages.map((msg) => (
              <div key={msg.id} className="flex gap-3">
                <div
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    msg.user === "You"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/80 bg-secondary text-foreground"
                  )}
                >
                  {msg.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-medium text-foreground">{msg.user}</span>
                    {msg.badge === "top" && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Top fan
                      </span>
                    )}
                    {msg.badge === "mod" && (
                      <span className="rounded bg-[#7fb3ff]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#7fb3ff]">
                        Mod
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">{msg.time}</span>
                  </div>
                  <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{msg.message}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSend} className="border-t border-border/60 p-4">
          <div className="flex items-center gap-2">
            <label htmlFor="chat-message" className="sr-only">
              Type a message
            </label>
            <input
              id="chat-message"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Share your reaction..."
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
              maxLength={240}
            />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!value.trim()}>
              <Send className="size-4" />
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Demo chat (local only). Sign in to join the live conversation.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
