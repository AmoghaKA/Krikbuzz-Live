"use client";

import { useState } from "react";
import { Sparkles, Send, Bot, User, LoaderCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { API_BASE_URL } from "@/lib/config";
import type { AiPrompt } from "@/lib/demo-data";

interface Exchange {
  question: string;
  answer: string;
}

export function AiAssistant({
  prompts,
  matchId = "demo",
}: {
  prompts: AiPrompt[];
  matchId?: string;
}) {
  const [input, setInput] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [isThinking, setIsThinking] = useState(false);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || isThinking) return;
    setIsThinking(true);
    setInput("");

    let answer: string;
    try {
      const res = await fetch(`${API_BASE_URL}/api/matches/${encodeURIComponent(matchId)}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      if (!res.ok) throw new Error("request failed");
      const data = (await res.json()) as { answer?: string };
      answer = typeof data.answer === "string" ? data.answer : "That information is unavailable right now.";
    } catch {
      answer = "Couldn't reach the match assistant. Please try again.";
    }

    setExchanges((prev) => [...prev.slice(-4), { question: q, answer }]);
    setIsThinking(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  return (
    <Card className="border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              Ask the Match AI
            </CardTitle>
            <CardDescription className="mt-1">
              Verified stats from the live match database
            </CardDescription>
          </div>
          <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-primary uppercase">
            Live data
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {prompts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void ask(p.question)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                "border-border/80 bg-secondary/40 text-muted-foreground hover:border-primary/20 hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="min-h-[180px] space-y-4 rounded-xl border border-border/60 bg-background/40 p-4">
          {exchanges.length === 0 && !isThinking && (
            <div className="flex h-full min-h-[148px] flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="size-5" />
              </div>
              <div>
                <p className="font-medium text-foreground">Ask about this match</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a suggested prompt or type your own question.
                </p>
              </div>
            </div>
          )}

          {exchanges.map((exchange, index) => (
            <div key={`${index}-${exchange.question}`} className="space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary/15 px-4 py-2.5 text-sm text-foreground">
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-primary/80 uppercase">
                    <User className="size-3" /> You
                  </div>
                  {exchange.question}
                </div>
              </div>
              <div className="flex gap-3">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Bot className="size-4" />
                </div>
                <div className="min-w-0 flex-1 rounded-2xl rounded-bl-md border border-border/60 bg-card px-4 py-3">
                  <p className="text-sm leading-6 text-muted-foreground">{exchange.answer}</p>
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="size-4" />
              </div>
              <div className="rounded-2xl rounded-bl-md border border-border/60 bg-card px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <LoaderCircle className="size-4 animate-spin text-primary" />
                  Reading verified match stats...
                </span>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="ai-question" className="sr-only">
            Ask a question about the match
          </label>
          <input
            id="ai-question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about runs, wickets, top scorer, or recent balls..."
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
          />
          <Button type="submit" size="icon" aria-label="Ask AI" disabled={!input.trim() || isThinking}>
            <Send className="size-4" />
          </Button>
        </form>
        <p className="text-[11px] text-muted-foreground">
          Answers use verified PostgreSQL match statistics only; no invented numbers.
        </p>
      </CardContent>
    </Card>
  );
}
