import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  MessageSquare,
  Radio,
  Shield,
  Trophy,
  Zap,
  Clock,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Zap,
    title: "Ball-by-ball, in real time",
    description:
      "Every delivery is stored in PostgreSQL and pushed to fans instantly over a native WebSocket engine built for low latency.",
  },
  {
    icon: BarChart3,
    title: "Live scorecards & insights",
    description:
      "Follow runs, wickets, overs, run rate, and momentum with a match centre designed for clarity on every screen.",
  },
  {
    icon: MessageSquare,
    title: "AI match assistant",
    description:
      "Ask natural questions about the game and get context-aware answers powered by live match data.",
  },
  {
    icon: Trophy,
    title: "Fan leaderboard & chat",
    description:
      "Compete with other fans, climb the leaderboard, and be part of the conversation as the match unfolds.",
  },
  {
    icon: Shield,
    title: "Secure roles & access",
    description:
      "JWT-based authentication with fan, scorer, and admin roles keeps scoring and admin actions protected.",
  },
  {
    icon: Radio,
    title: "Reliable reconnect",
    description:
      "Missed a moment? Reconnect with your last sequence number and replay every delivery in order—no gaps, no duplicates.",
  },
];

const stats = [
  { value: "< 1s", label: "Delivery latency" },
  { value: "50+", label: "Concurrent fans tested" },
  { value: "100%", label: "Ordered & deduped" },
  { value: "24/7", label: "Live demo match" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute top-40 right-[-10%] h-[320px] w-[320px] rounded-full bg-pitch/10 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,#000_60%,transparent_100%)]" />
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-8 lg:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold tracking-wide text-primary">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
              LIVE CRICKET, ENGINEERED FOR SPEED
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Every ball.
              <span className="block text-primary">Every moment. Live.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Krikbuzz Live delivers real-time cricket scores, ball-by-ball commentary,
              and match insights with a WebSocket engine built for accuracy—so fans never
              miss a turning point.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" className="h-11 px-6 text-sm font-semibold" asChild>
                <Link href="/sign-up">
                  Get started free
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-11 px-6 text-sm font-semibold" asChild>
                <Link href="/match">
                  <Radio className="size-4 text-primary" />
                  Watch live demo
                </Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-primary" />
                Real-time updates
              </div>
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-primary" />
                Secure accounts
              </div>
              <div className="flex items-center gap-2">
                <Users className="size-4 text-primary" />
                Built for fans
              </div>
            </div>
          </div>

          {/* Product preview card */}
          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="absolute -inset-1 rounded-3xl bg-gradient-to-br from-primary/20 via-transparent to-pitch/10 blur-xl" />
            <div className="relative rounded-2xl border border-border/80 bg-card/90 p-5 shadow-2xl shadow-black/30 backdrop-blur">
              <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                    Live Match
                  </p>
                  <p className="mt-1 text-lg font-semibold text-foreground">India vs Australia</p>
                  <p className="text-sm text-muted-foreground">T20 International · Mumbai</p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                    <span className="relative inline-flex size-2 rounded-full bg-red-400" />
                  </span>
                  LIVE
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">IND</p>
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">BATTING</span>
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                    186<span className="text-muted-foreground">/4</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">18.4 overs · RR 9.96</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-background/40 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">AUS</p>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">BOWLING</span>
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                    172<span className="text-muted-foreground">/8</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">20.0 overs · RR 8.60</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Last ball</p>
                  <span className="font-mono text-xs text-muted-foreground">seq #928</span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    4
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Boundary through covers</p>
                    <p className="text-xs text-muted-foreground">Kuldeep Yadav · Adam Zampa · 18.4 ov</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 border-t border-border/70 pt-4">
                <div className="flex -space-x-2">
                  {["A", "R", "S", "K"].map((letter, i) => (
                    <div
                      key={i}
                      className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-secondary text-[11px] font-semibold text-foreground"
                    >
                      {letter}
                    </div>
                  ))}
                  <div className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary">
                    +50
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Fans watching the live demo</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-border/60 bg-[#080d16]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center lg:text-left">
              <p className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{stat.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Why Krikbuzz Live</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Built for the moments that matter
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              From the first ball to the last wicket, Krikbuzz Live combines a real-time engine,
              clean match visuals, and fan-first features in one professional experience.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-border/80 bg-card/60 p-6 transition-colors hover:border-primary/30 hover:bg-card"
                >
                  <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 transition-transform group-hover:scale-105">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works / CTA */}
      <section className="border-b border-border/60 bg-[#080d16]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">How it works</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Follow a live match in seconds
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Create a free fan account, jump into the live match centre, and get every delivery
              the moment it happens.
            </p>

            <div className="mt-8 space-y-5">
              {[
                { step: "01", title: "Create your account", text: "Sign up as a fan in under a minute with secure email and password login." },
                { step: "02", title: "Open the match centre", text: "See the live scorecard, commentary, stats, and AI insights in one place." },
                { step: "03", title: "Stay in sync", text: "Our WebSocket engine delivers each ball in order and recovers missed deliveries on reconnect." },
              ].map((item) => (
                <div key={item.step} className="flex gap-4">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 font-mono text-sm font-semibold text-primary">
                    {item.step}
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{item.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card/70 p-8">
            <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_24px_rgba(184,240,43,0.25)]">
              <Activity className="size-6" />
            </div>
            <h3 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
              Ready for the next ball?
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Join Krikbuzz Live and experience a match centre built for real-time cricket.
              The demo match is running now.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button className="sm:flex-1" asChild>
                <Link href="/sign-up">Create free account</Link>
              </Button>
              <Button variant="outline" className="sm:flex-1" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              No credit card required. Fan accounts are free.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Activity className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Krikbuzz <span className="text-primary">Live</span>
              </p>
              <p className="text-xs text-muted-foreground">Real-time cricket match centre</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
            <Link href="/match" className="hover:text-foreground transition-colors">Live Match</Link>
            <Link href="/sign-in" className="hover:text-foreground transition-colors">Sign in</Link>
            <Link href="/sign-up" className="hover:text-foreground transition-colors">Sign up</Link>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 Krikbuzz Live. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
