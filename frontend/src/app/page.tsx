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
  Heart,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { LandingPreview } from "@/components/match/landing-preview";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Zap,
    title: "Ball-by-ball, in real time",
    description:
      "Every delivery is saved and pushed to fans instantly over a speedy live engine with low-latency updates.",
    color: "bg-violet-100 text-violet-500 ring-violet-200",
  },
  {
    icon: BarChart3,
    title: "Live scorecards & insights",
    description:
      "Follow runs, wickets, overs, and momentum with a match centre that's easy to read on every screen.",
    color: "bg-sky-100 text-sky-500 ring-sky-200",
  },
  {
    icon: MessageSquare,
    title: "AI match assistant",
    description:
      "Ask natural questions about the game and get friendly, grounded answers powered by live match data.",
    color: "bg-violet-100 text-violet-500 ring-violet-200",
  },
  {
    icon: Trophy,
    title: "Fan leaderboard & chat",
    description:
      "Make predictions, climb the leaderboard, and cheer with other fans as the match unfolds.",
    color: "bg-amber-100 text-amber-500 ring-amber-200",
  },
  {
    icon: Shield,
    title: "Secure roles & access",
    description:
      "Safe sign-in with fan and admin roles keeps accounts and admin actions protected.",
    color: "bg-emerald-100 text-emerald-500 ring-emerald-200",
  },
  {
    icon: Radio,
    title: "Reliable reconnect",
    description:
      "Missed a moment? We replay every missed ball in order so you never lose the story of the match.",
    color: "bg-rose-100 text-rose-500 ring-rose-200",
  },
];

const stats = [
  { value: "< 1s", label: "Delivery latency", emoji: "⚡" },
  { value: "Live", label: "Ball-by-ball feed", emoji: "🏏" },
  { value: "100%", label: "Ordered & deduped", emoji: "✨" },
  { value: "24/7", label: "Demo match running", emoji: "💖" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute top-32 right-[-8%] h-[320px] w-[320px] rounded-full bg-orange-200/40 blur-3xl" />
          <div className="absolute bottom-0 left-[5%] h-[220px] w-[220px] rounded-full bg-emerald-200/35 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(124,108,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,154,139,0.06)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,#000_60%,transparent_100%)]" />
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-10 lg:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-white/80 px-4 py-1.5 text-xs font-semibold tracking-wide text-primary shadow-sm shadow-violet-100 backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
              LIVE CRICKET, MADE CUTE & FAST
              <Sparkles className="size-3.5" />
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Every ball.
              <span className="mt-1 block bg-gradient-to-r from-primary via-[#9a8cff] to-[#ff9f8a] bg-clip-text text-transparent">
                Every moment. Extra cute.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Krikbuzz Live delivers real-time cricket scores, ball-by-ball commentary,
              and match insights with a speedy live engine &mdash; so fans never
              miss a magical turning point.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" className="h-12 rounded-full px-7 text-sm font-semibold shadow-lg shadow-violet-200/60 transition-transform hover:-translate-y-0.5" asChild>
                <Link href="/sign-up">
                  Get started free
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-12 rounded-full border-primary/20 bg-white/70 px-7 text-sm font-semibold hover:bg-violet-50" asChild>
                <Link href="/match">
                  <Radio className="size-4 text-primary" />
                  Watch live demo
                </Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-border/70">
                <Clock className="size-4 text-primary" />
                Real-time updates
              </div>
              <div className="flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-border/70">
                <Shield className="size-4 text-sky-400" />
                Secure accounts
              </div>
              <div className="flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-border/70">
                <Users className="size-4 text-emerald-400" />
                Built for fans
              </div>
            </div>
          </div>

          {/* Product preview card */}
          <div className="relative">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-violet-200/40 via-white to-orange-100/50 blur-1xl" />
            <LandingPreview />
            <div className="absolute -left-3 -top-3 hidden animate-floaty rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-primary shadow-lg shadow-violet-100 ring-1 ring-violet-100 sm:block">
              💖 live & lovely
            </div>
            <div className="absolute -bottom-3 -right-2 hidden animate-floaty rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-sky-500 shadow-lg shadow-sky-100 ring-1 ring-sky-100 [animation-delay:1.2s] sm:block">
              ✨ ball-by-ball
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-border/60 bg-white/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-border/70 bg-white/80 p-5 text-center shadow-sm shadow-violet-50/50 lg:text-left">
              <div className="mb-2 text-xl">{stat.emoji}</div>
              <p className="text-2xl font-extrabold tracking-tight text-primary sm:text-3xl">{stat.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-primary uppercase ring-1 ring-violet-100">
              <Heart className="size-3.5" /> Why Krikbuzz Live
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Built for the moments that make you squeal
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              From the first ball to the last wicket, Krikbuzz Live combines a real-time engine,
              sweet match visuals, and fan-first features in one cheerful experience.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-3xl border border-border/80 bg-white/80 p-6 shadow-sm shadow-violet-50/60 transition-all duration-200 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lg hover:shadow-violet-100/60"
                >
                  <div className={`flex size-12 items-center justify-center rounded-2xl ring-1 transition-transform group-hover:scale-110 ${feature.color}`}>
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-foreground">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works / CTA */}
      <section className="border-b border-border/60 bg-gradient-to-b from-violet-50/50 via-white to-orange-50/40">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              <Sparkles className="size-3.5" /> How it works
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Follow a live match in seconds
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Create a free fan account, jump into the live match centre, and get every delivery
              the moment it happens.
            </p>

            <div className="mt-8 space-y-5">
              {[
                { step: "01", title: "Create your account", text: "Sign up as a fan in under a minute with secure email and password login.", tint: "bg-violet-100 text-primary ring-violet-200" },
                { step: "02", title: "Open the match centre", text: "See the live scorecard, commentary, stats, and AI insights in one happy place.", tint: "bg-sky-100 text-sky-500 ring-sky-200" },
                { step: "03", title: "Stay in sync", text: "Our live engine delivers each ball in order and recovers missed deliveries on reconnect.", tint: "bg-emerald-100 text-emerald-500 ring-emerald-200" },
              ].map((item) => (
                <div key={item.step} className="flex gap-4">
                  <div className={`flex size-11 shrink-0 items-center justify-center rounded-2xl font-mono text-sm font-bold ring-1 ${item.tint}`}>
                    {item.step}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-violet-100 bg-white/90 p-8 shadow-xl shadow-violet-100/50">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-[#9a8cff] to-[#ffb088] text-white shadow-lg shadow-pink-200">
              <Activity className="size-7" />
            </div>
            <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-foreground">
              Ready for the next ball? ✨
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Join Krikbuzz Live and enjoy a match centre that feels as fun as the game itself.
              The demo match is running right now.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button className="h-11 rounded-full shadow-md shadow-violet-200/60 sm:flex-1" asChild>
                <Link href="/sign-up">Create free account</Link>
              </Button>
              <Button variant="outline" className="h-11 rounded-full border-primary/20 hover:bg-violet-50 sm:flex-1" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="text-primary">♥</span> No credit card required. Fan accounts are free.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-violet-100 text-primary ring-1 ring-violet-200">
              <Activity className="size-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Krikbuzz <span className="text-primary">Live</span>
              </p>
              <p className="text-xs text-muted-foreground">Your cute real-time cricket match centre</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-primary">Home</Link>
            <Link href="/match" className="transition-colors hover:text-primary">Live Match</Link>
            <Link href="/sign-in" className="transition-colors hover:text-primary">Sign in</Link>
            <Link href="/sign-up" className="transition-colors hover:text-primary">Sign up</Link>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 Krikbuzz Live. Made with ♥ for cricket fans.</p>
        </div>
      </footer>
    </div>
  );
}



