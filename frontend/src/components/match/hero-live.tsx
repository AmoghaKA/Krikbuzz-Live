import { MapPin, Clock, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Match } from "@/lib/demo-data";
import type { HeroStats } from "@/lib/stats";
import type { ConnectionState } from "@/lib/use-live-match";

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  connecting: "Connecting to live feed",
  live: "Live feed connected",
  reconnecting: "Reconnecting - recovering missed balls",
  offline: "Feed offline",
};

export function HeroLive({
  match,
  heroStats,
  connection = "connecting",
}: {
  match: Match;
  heroStats?: HeroStats | null;
  connection?: ConnectionState;
}) {
  const target = heroStats?.target;
  const need = heroStats?.need;
  const ballsRemaining = heroStats?.ballsRemaining;

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-violet-100/70"
      aria-label="Live match hero"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[48rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-orange-200/35 blur-3xl" />
        <div className="absolute bottom-0 left-10 h-48 w-48 rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(124,108,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,154,139,0.05)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_80%_at_50%_30%,black,transparent)]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Badge variant="live" className="gap-2 rounded-full border-violet-200 bg-white/80 px-3 py-1 text-[11px] tracking-wider uppercase shadow-sm">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-pulse-live rounded-full bg-primary" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </span>
                {match.status === "live" ? "Live Now" : `Match ${match.status}`}
              </Badge>
              <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase ring-1 ring-border/70">
                {match.tournament}
              </span>
            </div>

            <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="size-4 text-primary" />
              {match.venue}
            </p>

            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              <span className="text-balance">
                {match.teamA.flag} {match.teamA.short}{" "}
                <span className="text-violet-300">vs</span>{" "}
                {match.teamB.flag} {match.teamB.short}
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              <span className="font-semibold text-foreground">{match.need}</span>. Every delivery
              updates directly from the live match database.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-border/70">
                <Clock className="size-4 text-primary" />
                {match.statusText}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-border/70">
                <Flame className="size-4 text-amber-400" />
                {CONNECTION_LABELS[connection]}
              </span>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="rounded-full px-6 shadow-lg shadow-violet-200/60">
                <a href="#match">View live centre</a>
              </Button>
              <Button asChild variant="outline" className="rounded-full border-primary/20 bg-white/70 hover:bg-violet-50">
                <a href="#commentary">Ball-by-ball</a>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:w-[340px]">
            <div className="rounded-3xl border border-violet-100 bg-white/80 p-4 shadow-sm shadow-pink-50 backdrop-blur">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Target</p>
              <p className="mt-2 text-2xl font-extrabold text-foreground">{target ?? "--"}</p>
              <p className="mt-1 text-xs text-muted-foreground">to win</p>
            </div>
            <div className="rounded-3xl border border-primary/20 bg-violet-50/80 p-4 shadow-sm shadow-violet-100">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">Need</p>
              <p className="mt-2 text-2xl font-extrabold text-primary">{need ?? "--"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {ballsRemaining !== null ? `off ${ballsRemaining} balls` : "runs"}
              </p>
            </div>
            <div className="rounded-3xl border border-sky-100 bg-white/80 p-4 shadow-sm shadow-sky-50 backdrop-blur">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">CRR</p>
              <p className="mt-2 text-2xl font-extrabold text-foreground">
                {heroStats?.currentRunRate ?? "0.00"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">runs / over</p>
            </div>
            <div className="rounded-3xl border border-emerald-100 bg-white/80 p-4 shadow-sm shadow-emerald-50 backdrop-blur">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">REQ</p>
              <p className="mt-2 text-2xl font-extrabold text-foreground">
                {heroStats?.requiredRunRate ?? "--"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">runs / over</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


