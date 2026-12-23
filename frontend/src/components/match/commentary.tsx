import { MessageSquareText, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CommentaryBall } from "@/lib/demo-data";

function BallBadge({ ball }: { ball: CommentaryBall }) {
  const label = String(ball.runs);
  const styles: Record<CommentaryBall["kind"], string> = {
    normal: "bg-secondary text-foreground border-border/70",
    boundary: "bg-primary/15 text-primary border-primary/30",
    six: "bg-primary text-primary-foreground border-primary",
    wicket: "bg-[#ff5a6a]/15 text-[#ff7a86] border-[#ff5a6a]/30",
    extra: "bg-amber-400/10 text-amber-300 border-amber-400/30",
  };
  return (
    <div
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-bold",
        styles[ball.kind]
      )}
      aria-label={`Ball ${ball.ballLabel}, ${label}`}
    >
      {label}
    </div>
  );
}

function CommentarySkeleton() {
  return (
    <div className="space-y-4 p-5">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Commentary({
  balls,
  isLoading = false,
  error = null,
}: {
  balls: CommentaryBall[];
  isLoading?: boolean;
  error?: string | null;
}) {
  return (
    <Card id="commentary" className="border-border/80 bg-card/90">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Ball-by-ball commentary</CardTitle>
            <span className="relative ml-1 flex size-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-live rounded-full bg-primary" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
          </div>
          <CardDescription className="mt-1">Live feed from the middle</CardDescription>
        </div>
        <div className="hidden items-center gap-2 rounded-lg border border-border/70 bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground sm:flex">
          <MessageSquareText className="size-3.5 text-primary" />
          Auto-updating
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <CommentarySkeleton />
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <RefreshCw className="size-5" />
            </div>
            <div>
              <p className="font-medium text-foreground">Couldn&apos;t load commentary</p>
              <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            </div>
            <Button variant="outline" size="sm" className="mt-1">
              Try again
            </Button>
          </div>
        ) : balls.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <MessageSquareText className="size-5" />
            </div>
            <p className="font-medium text-foreground">No commentary yet</p>
            <p className="text-sm text-muted-foreground">Ball-by-ball updates will appear here when the innings begins.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {balls.map((ball, index) => (
              <li
                key={ball.id}
                className={cn(
                  "flex gap-4 px-5 py-4 transition-colors hover:bg-white/[0.015]",
                  index === 0 && "bg-primary/[0.03]"
                )}
              >
                <div className="flex flex-col items-center gap-2">
                  <BallBadge ball={ball} />
                  <span className="text-[10px] font-mono text-muted-foreground">{ball.ballLabel}</span>
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground/90">{ball.bowler}</span>
                    <span className="text-border">•</span>
                    <span>to {ball.batsman}</span>
                    {index === 0 && (
                      <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        Latest
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">
                    <span className="font-medium text-foreground/90">
                      {ball.kind === "wicket" ? "WICKET! " : ball.kind === "six" ? "SIX! " : ball.kind === "boundary" ? "FOUR! " : ""}
                    </span>
                    {ball.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
