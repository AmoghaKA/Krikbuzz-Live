"use client";

import { useState } from "react";
import Link from "next/link";
import { TrendingUp, BarChart3, Zap, Target, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AuthUser, PredictionBucket, PredictionRecord, PredictionSummary } from "@/lib/api-types";

const BUCKETS: { value: PredictionBucket; label: string }[] = [
  { value: "0-5", label: "0–5 runs" },
  { value: "6-10", label: "6–10 runs" },
  { value: "11+", label: "11+ runs" },
];

export function Predictions({
  summary,
  predictions,
  insights,
  nextTarget,
  user,
  canPredict = false,
  isLoading = false,
  error = null,
  onPredict,
}: {
  summary: PredictionSummary | null;
  predictions: PredictionRecord[];
  insights: { label: string; value: string }[];
  nextTarget: { innings: number; over: number } | null;
  user: AuthUser | null;
  canPredict?: boolean;
  isLoading?: boolean;
  error?: string | null;
  onPredict: (bucket: PredictionBucket) => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState<PredictionBucket | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  async function submit(bucket: PredictionBucket) {
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(bucket);
    try {
      await onPredict(bucket);
      setFormSuccess(
        `Predicted ${bucket} runs for innings ${nextTarget?.innings}, over ${(nextTarget?.over ?? 0) + 1}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to save prediction.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <Card className="border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Fan predictions</CardTitle>
            <CardDescription className="mt-1">Predict the next over&apos;s runs &amp; track your picks</CardDescription>
          </div>
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BarChart3 className="size-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 p-5">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
          </div>
        ) : (
          <>
            {nextTarget && (
              <div className="rounded-xl border border-primary/15 bg-primary/[0.04] p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Target className="size-4 text-primary" />
                  Next over prediction
                  <span className="ml-auto text-xs text-muted-foreground">
                    Innings {nextTarget.innings} · Over {nextTarget.over + 1}
                  </span>
                </div>
                {user ? (
                  canPredict ? (
                    <div className="flex flex-wrap gap-2">
                      {BUCKETS.map((bucket) => (
                        <Button
                          key={bucket.value}
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={submitting !== null}
                          className="border-border/80 bg-transparent hover:border-primary/40"
                          onClick={() => void submit(bucket.value)}
                        >
                          {submitting === bucket.value && <Loader2 className="size-3.5 animate-spin" />}
                          {bucket.label}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Prediction window closed for this over.
                    </p>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground">
                    <Link href="/sign-in" className="font-medium text-primary hover:underline underline-offset-4">
                      Sign in
                    </Link>{" "}
                    to predict runs in the next over and earn leaderboard points.
                  </p>
                )}
                {formError && <p className="mt-2 text-xs text-red-300" role="alert">{formError}</p>}
                {formSuccess && <p className="mt-2 text-xs text-emerald-300">{formSuccess}</p>}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              {(insights.length > 0
                ? insights
                : [
                    { label: "Total picks", value: String(summary?.total_predictions ?? 0) },
                    { label: "Correct", value: String(summary?.correct_predictions ?? 0) },
                    { label: "Points", value: String(summary?.total_points ?? 0) },
                  ]
              ).map((insight, i) => {
                const icons = [TrendingUp, Zap, BarChart3];
                const Icon = icons[i % icons.length];
                return (
                  <div
                    key={insight.label}
                    className="rounded-xl border border-border/70 bg-white/[0.02] p-4"
                  >
                    <div className="mb-2 flex items-center gap-2 text-muted-foreground">
                      <Icon className="size-4 text-primary" />
                      <span className="text-xs font-medium">{insight.label}</span>
                    </div>
                    <p className="text-base font-semibold text-foreground">{insight.value}</p>
                  </div>
                );
              })}
            </div>

            {error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-red-200" role="alert">
                {error}
              </p>
            )}

            {user && summary ? (
              <>
                <div className="grid grid-cols-3 gap-3 rounded-xl border border-border/70 bg-white/[0.02] p-4 text-center">
                  <div>
                    <p className="text-lg font-semibold text-foreground">{summary.total_predictions}</p>
                    <p className="text-[11px] text-muted-foreground">Predictions</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-foreground">{summary.correct_predictions}</p>
                    <p className="text-[11px] text-muted-foreground">Correct</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-primary">{summary.total_points}</p>
                    <p className="text-[11px] text-muted-foreground">Points</p>
                  </div>
                </div>

                {predictions.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No predictions yet. Pick a run bucket above to start earning points.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/40 rounded-xl border border-border/70">
                    {[...predictions].reverse().slice(0, 5).map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="text-muted-foreground">
                          Innings {p.innings} · Over {p.over + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-foreground">{p.bucket} runs</span>
                          <span
                            className={cn(
                              "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                              p.status === "scored"
                                ? "bg-primary/15 text-primary"
                                : "bg-secondary text-muted-foreground"
                            )}
                          >
                            {p.status === "scored" ? `+${p.points} pts` : "pending"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Sign in to track your predictions and points for this match.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
