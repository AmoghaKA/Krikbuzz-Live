import { API_BASE_URL, SOCKET_URL } from "./config";
import { getAccessToken } from "./auth";
import type {
  ApiMatch,
  AuthSession,
  AuthUser,
  BallRecord,
  ChatMessageRecord,
  CommentaryEntry,
  LeaderboardRow,
  PredictionBucket,
  PredictionRecord,
  PredictionSummary,
} from "./api-types";

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export interface ApiFetchOptions {
  method?: "GET" | "POST";
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** Single typed fetch wrapper for all Krikbuzz backend endpoints. */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = "GET", body, auth = false, signal, timeoutMs = 15000 } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = await getAccessToken();
    if (!token) throw new ApiError(401, "Sign in to continue.");
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
    const payload: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const message =
        payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : `Request failed (${res.status})`;
      throw new ApiError(res.status, message, payload);
    }
    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError" && !signal?.aborted) {
      throw new ApiError(504, "The server took too long to respond.");
    }
    throw new ApiError(0, "Could not reach the server. Check your connection.");
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

export const authApi = {
  signup(input: { name: string; email: string; password: string }) {
    return apiFetch<AuthSession>("/api/auth/signup", { method: "POST", body: input });
  },
  login(input: { email: string; password: string }) {
    return apiFetch<AuthSession>("/api/auth/login", { method: "POST", body: input });
  },
  /** Exchanges the active Supabase JWT for the PostgreSQL-backed user profile. */
  session() {
    return apiFetch<{ user: AuthUser } | AuthSession>("/api/auth/session", {
      method: "POST",
      auth: true,
    });
  },
  me() {
    return apiFetch<{ user: AuthUser }>("/api/me", { auth: true });
  },
};

export const matchesApi = {
  list(options?: { signal?: AbortSignal }) {
    return apiFetch<{ matches: ApiMatch[] }>("/api/matches", { signal: options?.signal });
  },
  balls(
    matchId: string,
    params: { since?: number; limit?: number; offset?: number } = {},
    options?: { signal?: AbortSignal }
  ) {
    const query = new URLSearchParams();
    if (params.since !== undefined) query.set("since", String(params.since));
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.offset !== undefined) query.set("offset", String(params.offset));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<{ balls: BallRecord[]; pagination?: { limit: number; offset: number; has_more: boolean } }>(
      `/api/matches/${encodeURIComponent(matchId)}/balls${suffix}`,
      { signal: options?.signal }
    );
  },
  commentary(matchId: string, params: { since?: number; limit?: number } = {}, options?: { signal?: AbortSignal }) {
    const query = new URLSearchParams();
    if (params.since !== undefined) query.set("since", String(params.since));
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<{ commentary: CommentaryEntry[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/commentary${suffix}`,
      { signal: options?.signal }
    );
  },
  leaderboard(matchId: string, options?: { signal?: AbortSignal }) {
    return apiFetch<{ match_id: string; leaderboard: LeaderboardRow[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
      { signal: options?.signal }
    );
  },
  predictions(matchId: string, options?: { signal?: AbortSignal }) {
    return apiFetch<{ predictions: PredictionRecord[]; summary: PredictionSummary }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions`,
      { auth: true, signal: options?.signal }
    );
  },
  createPrediction(matchId: string, input: { innings: number; over: number; bucket: PredictionBucket }) {
    return apiFetch<{ prediction: PredictionRecord }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions`,
      { method: "POST", body: input, auth: true }
    );
  },
  chat(matchId: string, limit = 100) {
    return apiFetch<{ messages: ChatMessageRecord[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat?limit=${limit}`
    );
  },
  sendChat(matchId: string, text: string) {
    return apiFetch<{ message: ChatMessageRecord }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
      { method: "POST", body: { text }, auth: true }
    );
  },
  ask(matchId: string, question: string) {
    return apiFetch<{ answer: string }>(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: "POST",
      body: { question },
    });
  },
};

/** Native WebSocket endpoint: ball-only stream with ordered replay after `since`. */
export function buildBallSocketUrl(matchId: string, since: number): string {
  const wsBase = SOCKET_URL.replace(/^http:/, "ws:").replace(/^https:/, "wss:").replace(/\/$/, "");
  return `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${Math.max(0, Math.floor(since))}`;
}
