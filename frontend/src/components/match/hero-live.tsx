import { MapPin, Clock, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Match } from "@/lib/demo-data";
import type { HeroStats } from "@/lib/stats";
import type { ConnectionState } from "@/lib/use-live-match";

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  connecting: "Connecting to live feed",
  live: "Live feed connected",
  reconnecting: "Reconnecting — recovering missed balls",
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
      className="relative overflow-hidden border-b border-border/60"
      aria-label="Live match hero"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[48rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(184,240,43,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(184,240,43,0.03)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_80%_at_50%_30%,black,transparent)]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Badge variant="live" className="gap-2 px-3 py-1 text-[11px] tracking-wider uppercase">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-pulse-live rounded-full bg-[#ff5a6a]" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#ff5a6a]" />
                </span>
                {match.status === "live" ? "Live Now" : `Match ${match.status}`}
              </Badge>
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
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
                <span className="text-muted-foreground">vs</span>{" "}
                {match.teamB.flag} {match.teamB.short}
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              <span className="text-foreground font-medium">{match.need}</span>. Every delivery
              updates directly from the live match database.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <Clock className="size-4 text-primary" />
                {match.statusText}
              </span>
              <span className="hidden h-4 w-px bg-border sm:block" />
              <span className="inline-flex items-center gap-2">
                <Flame className="size-4 text-[#ff8a4c]" />
                {CONNECTION_LABELS[connection]}
              </span>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="shadow-[0_0_24px_rgba(184,240,43,0.2)]">
                <a href="#match">View live centre</a>
              </Button>
              <Button asChild variant="outline" className="border-border/80 bg-transparent hover:bg-secondary">
                <a href="#commentary">Ball-by-ball</a>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:w-[340px]">
            <div className="rounded-2xl border border-border/80 bg-card/70 p-4 backdrop-blur">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Target</p>
              <p className="mt-2 text-2xl font-bold text-foreground">{target ?? "—"}</p>
              <p className="mt-1 text-xs text-muted-foreground">to win</p>
            </div>
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.06] p-4">
              <p className="text-xs font-medium tracking-wide text-primary/80 uppercase">Need</p>
              <p className="mt-2 text-2xl font-bold text-primary">{need ?? "—"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {ballsRemaining !== null ? `off ${ballsRemaining} balls` : "runs"}
              </p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card/70 p-4 backdrop-blur">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">CRR</p>
              <p className="mt-2 text-2xl font-bold text-foreground">
                {heroStats?.currentRunRate ?? "0.00"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">runs / over</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card/70 p-4 backdrop-blur">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">REQ</p>
              <p className="mt-2 text-2xl font-bold text-foreground">
                {heroStats?.requiredRunRate ?? "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">runs / over</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
