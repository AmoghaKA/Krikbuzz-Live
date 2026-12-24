import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Batter } from "@/lib/demo-data";

export function BattingStats({
  batters,
  subtitle = "Current innings",
  isLoading = false,
}: {
  batters: Batter[];
  subtitle?: string;
  isLoading?: boolean;
}) {
  return (
    <Card className="h-full border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Batting</CardTitle>
            <CardDescription className="mt-1">{subtitle}</CardDescription>
          </div>
          <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Top performers
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-7 w-full" />
          </div>
        ) : batters.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No batting figures yet for this innings.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Batter</th>
                  <th className="px-3 py-3 font-medium text-right">R</th>
                  <th className="px-3 py-3 font-medium text-right">B</th>
                  <th className="px-3 py-3 font-medium text-right">4s</th>
                  <th className="px-3 py-3 font-medium text-right">6s</th>
                  <th className="px-5 py-3 font-medium text-right">SR</th>
                </tr>
              </thead>
              <tbody>
                {batters.map((batter) => (
                  <tr
                    key={batter.name}
                    className={cn(
                      "border-b border-border/40 last:border-0 transition-colors hover:bg-white/[0.02]",
                      !batter.isOut && "bg-primary/[0.03]"
                    )}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn("font-medium", batter.isOut ? "text-muted-foreground" : "text-foreground")}>
                          {batter.name}
                        </span>
                        {batter.isStriker && (
                          <span className="inline-flex items-center rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                            *
                          </span>
                        )}
                        {!batter.isOut && !batter.isStriker && (
                          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">not out</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-foreground">{batter.runs}</td>
                    <td className="px-3 py-3 text-right text-muted-foreground">{batter.balls}</td>
                    <td className="px-3 py-3 text-right text-muted-foreground">{batter.fours}</td>
                    <td className="px-3 py-3 text-right text-muted-foreground">{batter.sixes}</td>
                    <td className="px-5 py-3 text-right text-muted-foreground">{batter.strikeRate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
