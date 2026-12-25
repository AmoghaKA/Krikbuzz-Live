import { API_BASE_URL } from "./config";
import { supabase } from "./supabase";
import type { AuthSession, AuthUser } from "./api-types";

export type { AuthSession, AuthUser };

/**
 * Only the non-sensitive application profile is cached in localStorage.
 * The JWT access/refresh tokens live exclusively in the Supabase Auth session
 * managed by @supabase/supabase-js (with automatic refresh).
 */
const PROFILE_STORAGE_KEY = "krikbuzz_profile";
const LEGACY_AUTH_KEY = "krikbuzz_auth";
const SESSION_COOKIE = "krikbuzz_session";

/** Non-sensitive flag used by Next.js Proxy to gate the landing page before render. */
function setSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_COOKIE}=1; Path=/; Max-Age=2592000; SameSite=Lax`;
}

function clearSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.removeItem(LEGACY_AUTH_KEY);
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed?.id || !parsed?.email || !parsed?.name) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role === "admin" || parsed.role === "scorer" ? parsed.role : "fan",
    };
  } catch {
    return null;
  }
}

export function storeUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(user));
  window.localStorage.removeItem(LEGACY_AUTH_KEY);
  setSessionCookie();
}

/** Installs the Supabase session and caches only the non-sensitive profile. */
export async function storeAuth(session: AuthSession): Promise<void> {
  if (supabase && session.refresh_token) {
    const { error } = await supabase.auth.setSession({
      access_token: session.token,
      refresh_token: session.refresh_token,
    });
    if (error) throw error;
  }
  storeUser(session.user);
}

export async function clearAuth(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut().catch(() => undefined);
  }
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_AUTH_KEY);
  }
  clearSessionCookie();
}

/** Returns a fresh, auto-refreshed Supabase access token (never from localStorage). */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function fetchCurrentUser(): Promise<AuthUser | null> {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: AuthUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

/**
 * Subscribes to Supabase auth state changes and emits the application profile.
 * Also listens for cross-tab profile changes.
 */
export function subscribeAuth(onChange: (user: AuthUser | null) => void): () => void {
  let active = true;

  const sync = (sessionPresent: boolean, sessionEmail?: string) => {
    if (!sessionPresent) {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(PROFILE_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_AUTH_KEY);
      }
      clearSessionCookie();
      onChange(null);
      return;
    }
    const cached = getStoredUser();
    if (cached && (!sessionEmail || cached.email === sessionEmail)) {
      onChange(cached);
      return;
    }
    void fetchCurrentUser().then((user) => {
      if (!active) return;
      if (user) storeUser(user);
      else clearSessionCookie();
      onChange(user);
    });
  };

  let subscription: { unsubscribe: () => void } | null = null;
  if (supabase) {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      sync(Boolean(session), session?.user.email);
    });
    subscription = data.subscription;
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (active) sync(Boolean(sessionData.session), sessionData.session?.user.email);
    });
  } else {
    sync(false);
  }

  const onStorage = () => sync(Boolean(supabase));
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return () => {
    active = false;
    subscription?.unsubscribe();
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}
