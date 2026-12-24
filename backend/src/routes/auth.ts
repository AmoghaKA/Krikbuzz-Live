import { Router, type Request, type Response } from "express";
import { env } from "../config/env";
import { getSupabaseAdminClient } from "../lib/supabase";
import { signInSupabaseUser } from "../lib/supabase-auth";
import { getOrCreateUserProfile } from "../services/user-profile";
import { requireAuth } from "../middleware/auth";

export const authRouter = Router();

class SupabaseAuthUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseAuthUnavailableError";
  }
}

function isDuplicateAuthUserError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = "code" in err && typeof err.code === "string" ? err.code : "";
  const message = "message" in err && typeof err.message === "string" ? err.message : "";
  return (
    /already (been )?registered|already exists|email_exists|user_already_exists|unique violation/i.test(message) ||
    code === "23505" ||
    code === "user_already_exists"
  );
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toAuthResponse(
  session: { access_token: string; refresh_token: string },
  user: { id: string; name: string; email: string; role: string }
) {
  return {
    token: session.access_token,
    refresh_token: session.refresh_token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

function dbConfigured(): boolean {
  return Boolean(env.databaseUrl);
}

/**
 * Provisions a confirmed user in Supabase Auth (auth.users) using the server-only
 * service role key. The on_auth_user_created database trigger automatically
 * creates the matching public.users profile with role=fan.
 */
async function createSupabaseAuthUser(
  email: string,
  password: string,
  name: string,
  id?: string
): Promise<string> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new SupabaseAuthUnavailableError("Supabase Auth is not configured");
  }

  const { data, error } = await admin.auth.admin.createUser({
    ...(id ? { id } : {}),
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (error) {
    if (isDuplicateAuthUserError(error)) {
      const conflict = new Error("An account with this email already exists") as Error & {
        code: string;
      };
      conflict.code = "23505";
      throw conflict;
    }
    console.error("[auth] Supabase Auth createUser failed:", error.message);
    throw new SupabaseAuthUnavailableError("Supabase Auth is unavailable");
  }
  if (!data.user?.id) {
    throw new SupabaseAuthUnavailableError("Supabase Auth did not return a user ID");
  }
  return data.user.id;
}

/**
 * POST /api/auth/session
 * Given a valid Supabase Auth access token, returns the canonical { token, user }
 * response with the role read from public.users.
 */
authRouter.post("/session", requireAuth, (req: Request, res: Response) => {
  const user = req.user!;
  res.status(200).json({
    token: req.headers.authorization!.slice("Bearer ".length).trim(),
    user: {
      id: user.sub,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

/**
 * POST /api/auth/signup
 * Body: { email, password, name }
 * Supabase Auth is the only user store. Returns a real Supabase session.
 */
authRouter.post("/signup", async (req: Request, res: Response) => {
  try {
    if (!dbConfigured()) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const { email, password, name } = req.body ?? {};

    if (typeof name !== "string" || name.trim().length === 0) {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    if (name.trim().length > 100) {
      res.status(400).json({ error: "Name must be 100 characters or fewer" });
      return;
    }
    if (typeof email !== "string" || !isValidEmail(email)) {
      res.status(400).json({ error: "A valid email is required" });
      return;
    }
    if (typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }
    if (password.length > 128) {
      res.status(400).json({ error: "Password must be 128 characters or fewer" });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const trimmedName = name.trim();
    const authUserId = await createSupabaseAuthUser(normalizedEmail, password, trimmedName);

    const session = await signInSupabaseUser(normalizedEmail, password);
    if (!session) {
      // Roll back the Auth user so no unusable account is left behind.
      await getSupabaseAdminClient()?.auth.admin.deleteUser(authUserId);
      throw new SupabaseAuthUnavailableError("Could not start Supabase session");
    }

    const profile = await getOrCreateUserProfile({
      id: session.user.id,
      email: session.user.email ?? normalizedEmail,
      name: trimmedName,
    });
    if (!profile) {
      await getSupabaseAdminClient()?.auth.admin.deleteUser(authUserId);
      throw new SupabaseAuthUnavailableError("Could not load user profile");
    }

    res.status(201).json(toAuthResponse(session, profile));
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505") {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    if (err instanceof SupabaseAuthUnavailableError) {
      res.status(503).json({ error: "Authentication service unavailable. Please try again." });
      return;
    }
    console.error("[auth] signup error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Authenticates exclusively with Supabase Auth and returns a real Supabase session.
 */
authRouter.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || !isValidEmail(email)) {
      res.status(400).json({ error: "A valid email is required" });
      return;
    }
    if (typeof password !== "string" || password.length === 0) {
      res.status(400).json({ error: "Password is required" });
      return;
    }

    const session = await signInSupabaseUser(normalizeEmail(email), password);
    if (!session) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const metadataName = session.user.user_metadata?.name;
    const profile = await getOrCreateUserProfile({
      id: session.user.id,
      email: session.user.email ?? normalizeEmail(email),
      name:
        typeof metadataName === "string" && metadataName.trim()
          ? metadataName.trim()
          : normalizeEmail(email).split("@")[0],
    });
    if (!profile) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    res.status(200).json(toAuthResponse(session, profile));
  } catch (err) {
    console.error("[auth] login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});
