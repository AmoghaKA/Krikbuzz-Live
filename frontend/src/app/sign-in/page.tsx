"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Loader2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { API_BASE_URL } from "@/lib/config";
import { storeAuth, type AuthSession, type AuthUser } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let session: AuthSession | null = null;

      if (supabase) {
        // Primary path: authenticate directly with Supabase Auth (auto-managed session + token refresh).
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (!authError && data.session) {
          // Load the application profile (role is stored in PostgreSQL).
          const res = await fetch(`${API_BASE_URL}/api/auth/session`, {
            method: "POST",
            headers: { Authorization: `Bearer ${data.session.access_token}` },
          });
          const profile = (await res.json().catch(() => null)) as
            | { token?: string; user?: AuthUser; error?: string }
            | null;
          if (!res.ok || !profile?.user) {
            setError(profile?.error || "Unable to load your profile. Please try again.");
            return;
          }
          session = {
            token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            user: profile.user,
          };
        }
      }

      if (!session) {
        // Backend login also backfills pre-Supabase accounts into Supabase Auth
        // on first sign-in and returns a real Supabase session.
        const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json().catch(() => null)) as
          | AuthSession
          | { error?: string }
          | null;

        if (!res.ok) {
          const message =
            data && typeof data === "object" && "error" in data && typeof data.error === "string"
              ? data.error
              : "Unable to sign in. Please try again.";
          setError(message);
          return;
        }
        if (!data || !("token" in data) || !("user" in data)) {
          setError("Unexpected response from server.");
          return;
        }
        session = data as AuthSession;
      }

      await storeAuth(session);
      router.push("/match");
      router.refresh();
    } catch {
      setError("Could not reach the server. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6">
        <Link href="/" className="inline-flex w-fit items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_24px_rgba(184,240,43,0.25)]">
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
                      <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-red-200">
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
              <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/40 p-10">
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
                <div className="mt-10 rounded-2xl border border-border/70 bg-background/50 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">India vs Australia</p>
                      <p className="text-xs text-muted-foreground">Live demo match</p>
                    </div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300">
                      <span className="size-1.5 rounded-full bg-red-400" />
                      LIVE
                    </span>
                  </div>
                  <p className="mt-4 font-mono text-2xl font-bold text-foreground">186/4 <span className="text-sm font-normal text-muted-foreground">(18.4 ov)</span></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
