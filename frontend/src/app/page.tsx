"use client";

import { useState } from "react";
import { Activity, Radio, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/config";

type HealthState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok" }
  | { status: "error"; message: string };

export default function Home() {
  const [health, setHealth] = useState<HealthState>({ status: "idle" });

  async function checkHealth() {
    setHealth({ status: "loading" });
    try {
      const res = await fetch(`${API_BASE_URL}/api/health`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { status?: string };
      if (data.status === "ok") {
        setHealth({ status: "ok" });
      } else {
        throw new Error("Unexpected response");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setHealth({ status: "error", message });
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-6 py-16">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-4 py-1.5 text-sm text-muted-foreground shadow-xs">
          <span className="inline-block size-2 rounded-full bg-emerald-500" />
          Project scaffold ready
        </div>

        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Activity className="size-6" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Krikbuzz <span className="text-primary">Live</span>
          </h1>
        </div>

        <p className="mt-5 max-w-2xl text-center text-base leading-7 text-muted-foreground sm:text-lg">
          A production-quality cricket live scoring platform. This initial setup
          wires the Next.js frontend, Express + Socket.IO backend, Supabase, and
          Gemini foundations.
        </p>

        <div className="mt-10 grid w-full max-w-3xl gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <Radio className="size-4" />
            </div>
            <h2 className="font-semibold">Realtime scoring</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Socket.IO channel ready for live match updates.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <Server className="size-4" />
            </div>
            <h2 className="font-semibold">API backend</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Express + TypeScript API with a health endpoint.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <Activity className="size-4" />
            </div>
            <h2 className="font-semibold">AI-ready</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Supabase and Gemini clients configured via env.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center gap-4 rounded-xl border bg-card p-6 shadow-xs">
          <div className="text-center">
            <p className="text-sm font-medium">Backend health check</p>
            <p className="mt-1 text-xs text-muted-foreground">
              GET {API_BASE_URL}/api/health
            </p>
          </div>
          <Button onClick={checkHealth} disabled={health.status === "loading"}>
            {health.status === "loading" ? "Checking..." : "Check backend health"}
          </Button>
          <div className="min-h-6 text-sm" aria-live="polite">
            {health.status === "idle" && (
              <span className="text-muted-foreground">Not checked yet.</span>
            )}
            {health.status === "ok" && (
              <span className="font-medium text-emerald-600">
                Backend is healthy (&#123; &quot;status&quot;: &quot;ok&quot; &#125;)
              </span>
            )}
            {health.status === "error" && (
              <span className="font-medium text-destructive">
                Could not reach backend: {health.message}
              </span>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
