import { TrendingUp, BarChart3, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Prediction } from "@/lib/demo-data";

export function Predictions({
  predictions,
  insights,
  isLoading = false,
}: {
  predictions: Prediction[];
  insights: { label: string; value: string }[];
  isLoading?: boolean;
}) {
  const a = predictions[0];
  const b = predictions[1];

  return (
    <Card className="border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Match predictions</CardTitle>
            <CardDescription className="mt-1">Live win probability & momentum</CardDescription>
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
            <Skeleton className="h-4 w-full rounded-full" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
          </div>
        ) : !a || !b ? (
          <div className="py-8 text-center">
            <p className="font-medium text-foreground">Predictions unavailable</p>
            <p className="mt-1 text-sm text-muted-foreground">We&apos;ll show win probabilities once the match is underway.</p>
          </div>
        ) : (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{a.team}</span>
                  <span className="text-lg font-bold text-primary">{a.winProbability}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-[#7fb3ff]">{b.winProbability}%</span>
                  <span className="font-semibold text-foreground">{b.team}</span>
                </div>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#1a2740]">
                <div
                  className="h-full rounded-l-full bg-primary transition-all duration-700"
                  style={{ width: `${a.winProbability}%` }}
                  aria-label={`${a.team} win probability ${a.winProbability}%`}
                />
                <div
                  className="h-full rounded-r-full bg-[#4f8df5] transition-all duration-700"
                  style={{ width: `${b.winProbability}%` }}
                  aria-label={`${b.team} win probability ${b.winProbability}%`}
                />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Based on current run rate, wickets in hand, and match situation (demo model).
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {insights.map((insight, i) => {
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

            <div className="rounded-xl border border-primary/15 bg-primary/[0.04] px-4 py-3">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-primary">Key moment: </span>
                Pant&apos;s 18.1 six swung the model +6% toward India.
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
