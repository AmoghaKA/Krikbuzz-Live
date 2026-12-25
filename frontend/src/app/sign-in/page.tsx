"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Loader2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuthUser } from "@/hooks/use-auth-user";
import { authApi } from "@/lib/api";
import { storeAuth } from "@/lib/auth";

export default function SignInPage() {
  const router = useRouter();
  const { user } = useAuthUser();

  useEffect(() => {
    if (user) router.replace("/match");
  }, [user, router]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // Backend login returns a real Supabase session plus the PostgreSQL profile/role.
      const session = await authApi.login({ email, password });
      await storeAuth(session);
      router.push("/match");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6">
        <Link href={user ? "/match" : "/"} className="inline-flex w-fit items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-white shadow-md shadow-emerald-900/10">
            <Activity className="size-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">
            Krikbuzz <span className="text-primary">Live</span>
          </span>
        </Link>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-2 lg:items-center">
            <div className="mx-auto w-full max-w-md">
              <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Welcome back</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Sign in to Krikbuzz Live
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Follow live matches, track every ball, and pick up right where you left off.
              </p>

              <Card className="mt-8 border-border/80 bg-card/80">
                <CardContent className="p-6 sm:p-7">
                  <form onSubmit={onSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="email" className="text-sm font-medium text-foreground">
                        Email address
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-lg border border-input bg-background/60 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none transition focus:border-primary/60 focus:ring-3 focus:ring-primary/15"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label htmlFor="password" className="text-sm font-medium text-foreground">
                          Password
                        </label>
                        <span className="text-xs text-muted-foreground">Min. 8 characters</span>
                      </div>
                      <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="h-11 w-full rounded-lg border border-input bg-background/60 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none transition focus:border-primary/60 focus:ring-3 focus:ring-primary/15"
                      />
                    </div>

                    {error && (
                      <div className="rounded-lg border border-destructive/30 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                        {error}
                      </div>
                    )}

                    <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          Signing in...
                        </>
                      ) : (
                        <>
                          Sign in
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </Button>
                  </form>

                  <p className="mt-6 text-center text-sm text-muted-foreground">
                    Don&apos;t have an account?{" "}
                    <Link href="/sign-up" className="font-medium text-primary hover:underline underline-offset-4">
                      Create one
                    </Link>
                  </p>
                </CardContent>
              </Card>

              <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="size-3.5 text-primary" />
                Secure sign-in powered by Supabase Auth.
              </p>
            </div>

            <div className="hidden lg:block">
              <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-white/90 p-10 shadow-xl shadow-emerald-950/5">
                <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-primary/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -left-10 size-56 rounded-full bg-pitch/10 blur-3xl" />
                <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">The match centre</p>
                <h2 className="mt-4 max-w-md text-3xl font-bold tracking-tight text-foreground">
                  Real-time cricket, built for real fans.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
                  Get ball-by-ball updates, live scorecards, AI insights, and fan features in one fast,
                  reliable experience.
                </p>
                <div className="mt-8 space-y-4">
                  {[
                    "Live WebSocket delivery with ordered replay on reconnect",
                    "Ball-by-ball scorecard, commentary, and match stats",
                    "Fan leaderboard, chat, and AI match assistant",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <div className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <svg viewBox="0 0 20 20" fill="currentColor" className="size-3.5" aria-hidden="true">
                          <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.42 0l-3.19-3.19a1 1 0 111.42-1.42l2.48 2.48 6.79-6.79a1 1 0 011.42 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <p className="text-sm leading-6 text-muted-foreground">{item}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-10 rounded-2xl border border-border/80 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">Live demo match</p>
                      <p className="text-xs text-muted-foreground">Real-time PostgreSQL score feed</p>
                    </div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                      <span className="size-1.5 rounded-full bg-red-600" />
                      LIVE
                    </span>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-muted-foreground">
                    Every delivery, score, and prediction comes straight from the live database.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



