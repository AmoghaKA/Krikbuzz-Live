"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Loader2, Shield, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { API_BASE_URL } from "@/lib/config";
import { storeAuth, type AuthSession } from "@/lib/auth";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json().catch(() => null)) as
        | AuthSession
        | { error?: string }
        | null;

      if (!res.ok) {
        const message =
          data && typeof data === "object" && "error" in data && typeof data.error === "string"
            ? data.error
            : "Unable to create account. Please try again.";
        setError(message);
        return;
      }

      if (!data || !("token" in data) || !("user" in data)) {
        setError("Unexpected response from server.");
        return;
      }

      await storeAuth(data as AuthSession);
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
            <div className="hidden lg:block">
              <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/40 p-10">
                <div className="pointer-events-none absolute -top-20 -left-16 size-72 rounded-full bg-primary/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -right-10 size-56 rounded-full bg-pitch/10 blur-3xl" />
                <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Join the action</p>
                <h2 className="mt-4 max-w-md text-3xl font-bold tracking-tight text-foreground">
                  Your front-row seat to every delivery.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
                  Create a free fan account and follow live cricket with real-time updates, smart insights,
                  and a match experience built for speed.
                </p>

                <div className="mt-8 space-y-4">
                  {[
                    { title: "Free fan account", text: "Sign up in seconds and jump straight into the live match centre." },
                    { title: "Real-time match feed", text: "Every ball delivered in order with reconnect-safe replay." },
                    { title: "Stats, chat, and AI", text: "Scorecards, commentary, fan features, and an AI assistant in one place." },
                  ].map((item) => (
                    <div key={item.title} className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                      <div>
                        <p className="text-sm font-medium text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{item.text}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-10 grid grid-cols-3 gap-3">
                  {[
                    { value: "<1s", label: "Latency" },
                    { value: "Live", label: "Demo match" },
                    { value: "Free", label: "Fan access" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-border/70 bg-background/50 px-4 py-4">
                      <p className="text-lg font-bold text-primary">{s.value}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-md">
              <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Get started</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Create your account
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Join Krikbuzz Live and never miss a ball.
              </p>

              <Card className="mt-8 border-border/80 bg-card/80">
                <CardContent className="p-6 sm:p-7">
                  <form onSubmit={onSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="name" className="text-sm font-medium text-foreground">
                        Full name
                      </label>
                      <input
                        id="name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        maxLength={100}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="h-11 w-full rounded-lg border border-input bg-background/60 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none transition focus:border-primary/60 focus:ring-3 focus:ring-primary/15"
                      />
                    </div>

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
                        <span className="text-xs text-muted-foreground">At least 8 characters</span>
                      </div>
                      <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a password"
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
                          Creating account...
                        </>
                      ) : (
                        <>
                          Create account
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </Button>
                  </form>

                  <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
                    By creating an account, you agree to use Krikbuzz Live responsibly.
                  </p>

                  <p className="mt-5 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link href="/sign-in" className="font-medium text-primary hover:underline underline-offset-4">
                      Sign in
                    </Link>
                  </p>
                </CardContent>
              </Card>

              <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="size-3.5 text-primary" />
                Your password is hashed before storage. Fan role is assigned by default.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
