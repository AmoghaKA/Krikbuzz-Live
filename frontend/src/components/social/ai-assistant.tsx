"use client";

import { useState } from "react";
import { Sparkles, Send, Bot, User, LoaderCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AiPrompt } from "@/lib/demo-data";

interface AiResponse {
  question: string;
  answer: string;
  bullets: string[];
}

export function AiAssistant({
  prompts,
  sampleResponse,
}: {
  prompts: AiPrompt[];
  sampleResponse: AiResponse;
}) {
  const [input, setInput] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [response, setResponse] = useState<AiResponse | null>(null);
  const [isThinking, setIsThinking] = useState(false);

  function ask(question: string) {
    const q = question.trim();
    if (!q) return;
    setActiveQuestion(q);
    setResponse(null);
    setIsThinking(true);
    // Simulate AI thinking (UI demo only, no backend)
    window.setTimeout(() => {
      setResponse({
        ...sampleResponse,
        question: q,
        answer:
          q === sampleResponse.question
            ? sampleResponse.answer
            : `Here's a quick match read for "${q}": India are ahead in this chase with wickets in hand and a manageable required rate. The key factor is the Kohli–Pant partnership; if it holds for 2 more overs, India's win probability stays above 65%. (Demo response — AI backend not connected yet.)`,
        bullets:
          q === sampleResponse.question
            ? sampleResponse.bullets
            : [
                "India need 7 off 9 balls (REQ 4.67)",
                "Set batter at crease: Kohli 72* (44)",
                "Australia's best lever: a wicket in the next over",
              ],
      });
      setIsThinking(false);
    }, 700);
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    ask(input);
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
              Instant context on the game, players, and strategy
            </CardDescription>
          </div>
          <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-primary uppercase">
            Preview
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {prompts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => ask(p.question)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                activeQuestion === p.question
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-primary/20 hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="min-h-[180px] space-y-4 rounded-xl border border-border/60 bg-background/40 p-4">
          {!activeQuestion && !isThinking && !response && (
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

          {activeQuestion && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary/15 px-4 py-2.5 text-sm text-foreground">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-primary/80 uppercase">
                  <User className="size-3" /> You
                </div>
                {activeQuestion}
              </div>
            </div>
          )}

          {isThinking && (
            <div className="flex gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="size-4" />
              </div>
              <div className="rounded-2xl rounded-bl-md border border-border/60 bg-card px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <LoaderCircle className="size-4 animate-spin text-primary" />
                  Reading the match situation...
                </span>
              </div>
            </div>
          )}

          {response && !isThinking && (
            <div className="flex gap-3">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="size-4" />
              </div>
              <div className="min-w-0 flex-1 rounded-2xl rounded-bl-md border border-border/60 bg-card px-4 py-3">
                <p className="text-sm leading-6 text-muted-foreground">{response.answer}</p>
                <ul className="mt-3 space-y-1.5">
                  {response.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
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
            placeholder="Ask about win chances, players, or strategy..."
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
          />
          <Button type="submit" size="icon" aria-label="Ask AI" disabled={!input.trim() || isThinking}>
            <Send className="size-4" />
          </Button>
        </form>
        <p className="text-[11px] text-muted-foreground">
          Demo assistant. Responses are sample data until the Gemini backend is connected.
        </p>
      </CardContent>
    </Card>
  );
}
