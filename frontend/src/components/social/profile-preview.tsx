import Link from "next/link";
import { User, Star, Target, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AuthUser, PredictionSummary } from "@/lib/api-types";

export function ProfilePreview({
  user = null,
  summary = null,
  rank = null,
  isLoading = false,
}: {
  user?: AuthUser | null;
  summary?: PredictionSummary | null;
  rank?: number | null;
  isLoading?: boolean;
}) {
  const accuracy =
    summary && summary.scored_predictions > 0
      ? `${Math.round((summary.correct_predictions / summary.scored_predictions) * 100)}%`
      : "—";

  return (
    <Card id="profile" className="border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User className="size-4 text-primary" />
              Your profile
            </CardTitle>
            <CardDescription className="mt-1">Your fan stats at a glance</CardDescription>
          </div>
          {user ? (
            <Button variant="outline" size="sm" className="border-border/80 bg-transparent" asChild>
              <Link href="/match#predictions">Predict</Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="border-border/80 bg-transparent" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-5">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-14 w-full" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-lg font-bold text-primary">
                {user ? user.name.charAt(0).toUpperCase() : "K"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">
                  {user ? user.name : "Krikbuzz Fan"}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {user ? user.email : "Sign in to track predictions & rank"}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
                  <Star className="size-3.5 text-primary" />
                  <span className="text-[11px]">Points</span>
                </div>
                <p className="text-lg font-semibold text-foreground">{summary?.total_points ?? "—"}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
                  <Target className="size-3.5 text-primary" />
                  <span className="text-[11px]">Accuracy</span>
                </div>
                <p className="text-lg font-semibold text-foreground">{accuracy}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
                  <TrendingUp className="size-3.5 text-primary" />
                  <span className="text-[11px]">Rank</span>
                </div>
                <p className="text-lg font-semibold text-foreground">{rank !== null ? `#${rank}` : "—"}</p>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
