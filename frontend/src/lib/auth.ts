import { supabase } from "./supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "fan" | "scorer" | "admin";
}

export interface AuthSession {
  token: string;
  refresh_token?: string;
  user: AuthUser;
}

const STORAGE_KEY = "krikbuzz_auth";

export function getStoredAuth(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.user?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Persists the Supabase session in the Supabase client and app session cache. */
export async function storeAuth(session: AuthSession): Promise<void> {
  if (session.refresh_token && supabase) {
    await supabase.auth.setSession({
      access_token: session.token,
      refresh_token: session.refresh_token,
    });
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export async function clearAuth(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut().catch(() => undefined);
  }
  window.localStorage.removeItem(STORAGE_KEY);
}

/** Returns a fresh Supabase access token (auto-refreshed) for API requests. */
export async function getAccessToken(): Promise<string | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) return data.session.access_token;
  }
  return getStoredAuth()?.token ?? null;
}
