import { Trophy, ArrowUpRight, Minus, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/lib/demo-data";

function TrendIcon({ trend }: { trend: LeaderboardEntry["trend"] }) {
  if (trend === "up") return <TrendingUp className="size-3.5 text-emerald-400" />;
  if (trend === "down") return <TrendingDown className="size-3.5 text-[#ff7a86]" />;
  return <Minus className="size-3.5 text-muted-foreground" />;
}

export function LeaderboardPreview({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <Card id="leaderboard" className="border-border/80 bg-card/90">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="size-4 text-primary" />
            Leaderboard
          </CardTitle>
          <CardDescription className="mt-1">Top predictors this tournament</CardDescription>
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
          View all
          <ArrowUpRight className="size-4" />
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {entries.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="font-medium text-foreground">No rankings yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Make predictions to appear on the leaderboard.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {entries.map((entry) => (
              <li
                key={entry.rank}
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
                        entry.rank === 2 && "bg-[#c7d2e1] text-[#0a101a]",
                        entry.rank === 3 && "bg-[#d6a06a] text-[#0a101a]"
                      )}
                    >
                      {entry.rank}
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">{entry.rank}</span>
                  )}
                </div>
                <div className="flex size-9 items-center justify-center rounded-full border border-border/80 bg-secondary text-xs font-semibold text-foreground">
                  {entry.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">{entry.accuracy} accuracy</p>
                </div>
                <div className="flex items-center gap-3">
                  <TrendIcon trend={entry.trend} />
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground">{entry.points.toLocaleString()}</p>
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
