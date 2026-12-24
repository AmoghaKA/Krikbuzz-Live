import type { NextFunction, Request, Response } from "express";
import { verifySupabaseAccessToken } from "../lib/supabase-auth";
import { getOrCreateUserProfile } from "../services/user-profile";
import type { UserRole } from "../types/user";

/**
 * Authenticates a Bearer Supabase Auth access token via Supabase (source of truth).
 * The user's role is always read from public.users, never from client input or
 * token claims, so users cannot self-assign admin/scorer.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const identity = await verifySupabaseAccessToken(token);
    if (!identity) {
      res.status(401).json({ error: "Invalid or expired token" });
      return;
    }

    const profile = await getOrCreateUserProfile(identity);
    if (!profile) {
      res.status(401).json({ error: "User profile not found" });
      return;
    }

    req.user = {
      sub: profile.id,
      email: profile.email,
      role: profile.role,
      name: profile.name,
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden: insufficient permissions" });
      return;
    }
    next();
  };
}
