"use client";

import { useEffect, useState } from "react";
import { getStoredUser, subscribeAuth, type AuthUser } from "@/lib/auth";

/** Tracks the Supabase-backed client profile and reports when auth is resolved. */
export function useAuthUser(): { user: AuthUser | null; ready: boolean } {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) {
      setUser(cached);
      setReady(true);
    }
    return subscribeAuth((next) => {
      setUser(next);
      setReady(true);
    });
  }, []);

  return { user, ready };
}
