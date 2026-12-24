import { TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Match } from "@/lib/demo-data";
import type { HeroStats } from "@/lib/stats";
import type { ConnectionState } from "@/lib/use-live-match";

function TeamRow({
  name,
  short,
  flag,
  runs,
  wickets,
  overs,
  runRate,
  active,
}: {
  name: string;
  short: string;
  flag: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: string;
  active: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-xl border px-4 py-4 transition-colors sm:px-5",
        active
          ? "border-primary/25 bg-primary/[0.05]"
          : "border-transparent bg-white/[0.02]"
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-xl">
          {flag}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-base font-semibold text-foreground">{name}</p>
            {active && (
              <span className="hidden rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-primary uppercase sm:inline-flex">
                Batting
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{short} • RR {runRate}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {runs}
          <span className="text-muted-foreground">/{wickets}</span>
        </p>
        <p className="text-xs text-muted-foreground">{overs} overs</p>
      </div>
    </div>
  );
}

export function Scorecard({
  match,
  heroStats,
  connection = "connecting",
  isLoading = false,
}: {
  match: Match;
  heroStats?: HeroStats | null;
  connection?: ConnectionState;
  isLoading?: boolean;
}) {
  return (
    <Card className="overflow-hidden border-border/80 bg-card/90">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="live" className="gap-2">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex h-full w-full animate-pulse-live rounded-full bg-[#ff5a6a]" />
                <span className="relative inline-flex size-1.5 rounded-full bg-[#ff5a6a]" />
              </span>
              {match.status === "live" ? "LIVE" : match.status.toUpperCase()}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {connection === "live" ? match.statusText : `${match.statusText} · ${connection}`}
            </span>
          </div>
          <CardTitle className="text-lg sm:text-xl">Scorecard</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">{match.tournament}</p>
        </div>
        <div className="hidden rounded-xl border border-border/70 bg-secondary/50 px-3 py-2 text-right sm:block">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Run rate</p>
          <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary">
            <TrendingUp className="size-3.5" />
            {heroStats?.currentRunRate ?? "0.00"}
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4 sm:p-5">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-12 rounded-xl" />
          </div>
        ) : (
          <>
            <TeamRow
              name={match.teamA.name}
              short={match.teamA.short}
              flag={match.teamA.flag}
              runs={match.teamA.runs}
              wickets={match.teamA.wickets}
              overs={match.teamA.overs}
              runRate={match.teamA.runRate}
              active={match.battingTeam === "A"}
            />
            <TeamRow
              name={match.teamB.name}
              short={match.teamB.short}
              flag={match.teamB.flag}
              runs={match.teamB.runs}
              wickets={match.teamB.wickets}
              overs={match.teamB.overs}
              runRate={match.teamB.runRate}
              active={match.battingTeam === "B"}
            />

            <div className="mt-2 rounded-xl border border-primary/15 bg-primary/[0.05] px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                <span className="text-primary">Match situation: </span>
                {match.need}
              </p>
            </div>

            <p className="px-1 text-xs text-muted-foreground">{match.toss}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
