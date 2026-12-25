"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Gauge,
  MonitorSmartphone,
  Radio,
  Shield,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { LandingNavbar } from "@/components/layout/landing-navbar";
import { Button } from "@/components/ui/button";
import { useAuthUser } from "@/hooks/use-auth-user";

const features = [
  {
    icon: Zap,
    title: "Ball-by-ball, in real time",
    description:
      "Every delivery is saved and pushed to fans instantly over a speedy live engine with low-latency updates.",
    color: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  },
  {
    icon: BarChart3,
    title: "Clear live scorecards",
    description:
      "Follow runs, wickets, overs, and run rates in a scorecard that stays easy to read on every screen.",
    color: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  {
    icon: Gauge,
    title: "Built for speed",
    description:
      "A lightweight, focused match centre keeps the action front and center without unnecessary clutter.",
    color: "bg-amber-50 text-amber-700 ring-amber-100",
  },
  {
    icon: Radio,
    title: "Reliable reconnect",
    description:
      "Missed a moment? Updates arrive in order so you never lose the story of the match.",
    color: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  {
    icon: Shield,
    title: "Secure accounts",
    description:
      "Safe sign-in powered by Supabase Auth keeps your account protected.",
    color: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  },
  {
    icon: MonitorSmartphone,
    title: "Made for every screen",
    description:
      "A responsive layout that feels just as good on your phone as it does on desktop.",
    color: "bg-amber-50 text-amber-700 ring-amber-100",
  },
];

const stats = [
  { value: "< 1s", label: "Delivery latency", icon: Clock },
  { value: "Live", label: "Ball-by-ball feed", icon: Radio },
  { value: "100%", label: "Ordered & deduplicated", icon: CheckCircle2 },
  { value: "24/7", label: "Always on", icon: Activity },
];

export default function LandingPage() {
  const router = useRouter();
  const { user, ready } = useAuthUser();

  useEffect(() => {
    if (user) router.replace("/match");
  }, [user, router]);

  // Signed-in users are redirected before any landing content can be shown.
  if (!ready || user) {
    return <div className="min-h-screen bg-background" aria-hidden="true" />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-emerald-100/70 blur-3xl" />
          <div className="absolute top-32 right-[-8%] h-[320px] w-[320px] rounded-full bg-amber-100/60 blur-3xl" />
          <div className="absolute bottom-0 left-[5%] h-[220px] w-[220px] rounded-full bg-emerald-100/70 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(22,116,71,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(22,116,71,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,#000_60%,transparent_100%)]" />
        </div>

        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-24 lg:py-28">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/90 px-4 py-1.5 text-xs font-semibold tracking-wide text-primary shadow-sm backdrop-blur">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-600 opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-red-600" />
            </span>
            LIVE CRICKET, WITHOUT THE WAIT
            <Sparkles className="size-3.5" />
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Every ball.
            <span className="mt-1 block bg-gradient-to-r from-primary via-[#37905d] to-[#b77720] bg-clip-text text-transparent">
              Every moment. Live.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Follow every delivery as it happens. Live scores, sharp match insights,
            and ball-by-ball commentary come together in one fast, beautifully clear match centre.
          </p>

          <div className="mt-8 flex justify-center">
            <Button size="lg" className="h-12 rounded-full px-7 text-sm font-semibold shadow-lg shadow-emerald-900/15 transition-transform hover:-translate-y-0.5" asChild>
              <Link href="/sign-up">
                Get started free
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 ring-1 ring-border">
              <Clock className="size-4 text-primary" />
              Real-time updates
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 ring-1 ring-border">
              <Shield className="size-4 text-sky-400" />
              Secure accounts
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 ring-1 ring-border">
              <Users className="size-4 text-emerald-400" />
              Built for fans
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section id="stats" className="scroll-mt-20 border-b border-border/60 bg-white/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-border/80 bg-white p-5 shadow-sm lg:text-left">
              <stat.icon className="mb-3 size-5 text-primary" />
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
            <p className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-primary uppercase ring-1 ring-emerald-100">
              <Sparkles className="size-3.5" /> Why Krikbuzz Live
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Everything you need to follow the game
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              From the first ball to the final wicket, keep the score and the story together
              in one focused experience.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-border/80 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg hover:shadow-emerald-900/5"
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
      <section id="how-it-works" className="scroll-mt-20 border-b border-border/60 bg-gradient-to-b from-emerald-50/50 via-white to-amber-50/30">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              <Sparkles className="size-3.5" /> How it works
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Follow a live match in seconds
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Join the match in seconds and get every delivery as it happens, with stats and insights
              close at hand.
            </p>

            <div className="mt-8 space-y-5">
              {[
                { step: "01", title: "Create your account", text: "Sign up with your email and securely pick up where you left off.", tint: "bg-emerald-50 text-primary ring-emerald-100" },
                { step: "02", title: "Open the match centre", text: "Follow the scorecard, commentary, and player stats.", tint: "bg-amber-50 text-amber-700 ring-amber-100" },
                { step: "03", title: "Stay in sync", text: "Every delivery arrives in order, with missed moments recovered on reconnect.", tint: "bg-slate-100 text-slate-700 ring-slate-200" },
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

          <div className="rounded-3xl border border-border bg-white p-8 shadow-xl shadow-emerald-950/5">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-emerald-900/15">
              <Activity className="size-7" />
            </div>
            <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-foreground">
              Ready for the next ball?
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Create a free fan account to follow the live score and stay close to every moment of the game.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button className="h-11 rounded-full shadow-md shadow-emerald-900/10 sm:flex-1" asChild>
                <Link href="/sign-up">Create free account</Link>
              </Button>
              <Button variant="outline" className="h-11 rounded-full border-border hover:bg-emerald-50 sm:flex-1" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="size-3.5 text-primary" /> Free fan accounts. No credit card required.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-white/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-white">
              <Activity className="size-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Krikbuzz <span className="text-primary">Live</span>
              </p>
              <p className="text-xs text-muted-foreground">Live scores. Every moment.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-primary">Home</Link>
            <Link href="/sign-in" className="transition-colors hover:text-primary">Sign in</Link>
            <Link href="/sign-up" className="transition-colors hover:text-primary">Sign up</Link>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 Krikbuzz Live. Made for cricket fans.</p>
        </div>
      </footer>
    </div>
  );
}
