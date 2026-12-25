import { Trophy, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { LeaderboardRow } from "@/lib/api-types";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function accuracy(entry: LeaderboardRow): string {
  if (entry.total_predictions === 0) return "â€”";
  return `${Math.round((entry.correct_predictions / entry.total_predictions) * 100)}%`;
}

export function LeaderboardPreview({
  entries,
  isLoading = false,
  error = null,
}: {
  entries: LeaderboardRow[];
  isLoading?: boolean;
  error?: string | null;
}) {
  return (
    <Card id="leaderboard" className="border-border/80 bg-card/90">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="size-4 text-primary" />
            Leaderboard
          </CardTitle>
          <CardDescription className="mt-1">Top predictors for this match</CardDescription>
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" asChild>
          <a href="#predictions">
            Predict
            <ArrowUpRight className="size-4" />
          </a>
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <div className="px-6 py-10 text-center">
            <p className="font-medium text-foreground">Leaderboard unavailable</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="font-medium text-foreground">No rankings yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Make predictions to appear on the leaderboard.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {entries.slice(0, 10).map((entry) => (
              <li
                key={entry.user_id}
                className={cn(
                  "flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.02]",
                  entry.rank === 1 && "bg-primary/[0.04]"
                )}
              >
                <div className="flex w-8 items-center justify-center">
                  {entry.rank <= 3 ? (
                    <span
                      className={cn(
                        "flex size-7 items-center justify-center rounded-full text-xs font-bold",
                        entry.rank === 1 && "bg-primary text-primary-foreground",
                        entry.rank === 2 && "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
                        entry.rank === 3 && "bg-amber-100 text-amber-700 ring-1 ring-amber-200"
                      )}
                    >
                      {entry.rank}
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">{entry.rank}</span>
                  )}
                </div>
                <div className="flex size-9 items-center justify-center rounded-full border border-border/80 bg-secondary text-xs font-semibold text-foreground">
                  {initials(entry.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">{accuracy(entry)} accuracy</p>
                </div>
                <div className="flex items-center gap-3">
                  <Minus className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground">{entry.total_points.toLocaleString()}</p>
                    <p className="text-[10px] tracking-wide text-muted-foreground uppercase">pts</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

