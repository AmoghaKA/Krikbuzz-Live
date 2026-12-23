import { Router, type Request, type Response } from "express";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";
import { hashPassword, verifyPassword } from "../lib/password";
import { signAuthToken, type UserRole } from "../lib/jwt";

export const authRouter = Router();

interface DbUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
}

function isValidEmail(email: string): boolean {
  // Pragmatic validation: enough to reject obvious bad input without being over-restrictive.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toAuthResponse(user: { id: string; name: string; email: string; role: UserRole }) {
  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  return {
    token,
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
 * POST /api/auth/signup
 * Body: { email, password, name }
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

    // Check for duplicate registration.
    const existing = await pool.query<{ id: string }>(
      "select id from public.users where email = $1 limit 1",
      [normalizedEmail]
    );
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await hashPassword(password);

    // IMPORTANT: role is hard-coded to 'fan'. Never trust client input for role.
    const result = await pool.query<DbUserRow>(
      `insert into public.users (name, email, password_hash, role)
       values ($1, $2, $3, 'fan')
       returning id, name, email, role`,
      [trimmedName, normalizedEmail, passwordHash]
    );

    const user = result.rows[0];
    res.status(201).json(toAuthResponse(user));
  } catch (err: unknown) {
    // Handle unique constraint race (duplicate email).
    if (typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505") {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    if (isDbUnavailableError(err)) {
      console.error("[auth] signup DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[auth] signup error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
authRouter.post("/login", async (req: Request, res: Response) => {
  try {
    if (!dbConfigured()) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || !isValidEmail(email)) {
      res.status(400).json({ error: "A valid email is required" });
      return;
    }
    if (typeof password !== "string" || password.length === 0) {
      res.status(400).json({ error: "Password is required" });
      return;
    }

    const normalizedEmail = normalizeEmail(email);

    const result = await pool.query<DbUserRow>(
      "select id, name, email, password_hash, role from public.users where email = $1 limit 1",
      [normalizedEmail]
    );

    const user = result.rows[0];
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    res.status(200).json(
      toAuthResponse({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      })
    );
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[auth] login DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[auth] login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});
