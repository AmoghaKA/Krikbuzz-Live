/**
 * Real Supabase Auth + PostgreSQL integration test.
 * Exercises signup, real Supabase session tokens, /api/auth/session, /api/me,
 * direct anon signInWithPassword, login, validation, duplicate handling,
 * trigger-created profiles, and role-escalation protection against the live project.
 *
 * Run: npm run test:supabase-auth
 */
import assert from "assert/strict";
import http from "http";
import { createApp } from "../src/app";
import { pool } from "../src/db/pool";
import { getSupabaseAdminClient, getSupabaseClient } from "../src/lib/supabase";

interface AuthResponse {
  token: string;
  refresh_token?: string;
  user: { id: string; name: string; email: string; role: string };
}

async function main() {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be set in backend/.env");
  assert.ok(
    !process.env.DATABASE_URL.includes("mock"),
    "test:supabase-auth must run against a real database, not the mock URL"
  );

  const admin = getSupabaseAdminClient();
  const anon = getSupabaseClient();
  assert.ok(admin, "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured");
  assert.ok(anon, "SUPABASE_URL and SUPABASE_ANON_KEY must be configured");

  // Verify database connectivity and role context.
  const conn = await pool.query<{ current_user: string; bypassrls: boolean }>(
    "select current_user, (select rolbypassrls from pg_roles where rolname = current_user) as bypassrls"
  );
  console.log("Supabase connected as:", conn.rows[0].current_user, "(bypassrls:", conn.rows[0].bypassrls + ")");

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  const post = async (path: string, body: unknown, token?: string) => {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as any };
  };
  const get = async (path: string, token?: string) => {
    const res = await fetch(`${base}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as any };
  };

  const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const email = `supabase_auth_${suffix}@gmail.com`;
  const mixedCaseEmail = email.replace("supabase", "SupaBase");
  const name = "Supabase Auth Test";
  const password = "SupaSecurePass123!";

  let createdUserId: string | null = null;
  let createdAuthUserId: string | null = null;
  try {
    // 0) Browser CORS preflight from the Next.js dev origin.
    const preflight = await fetch(`${base}/api/auth/signup`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:3000",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "http://localhost:3000");
    console.log("PASS CORS preflight allows frontend origin");

    // 1) Signup with mixed-case email and attempted role escalation.
    const signup = await post("/api/auth/signup", {
      name,
      email: mixedCaseEmail,
      password,
      role: "admin",
    });
    assert.equal(signup.status, 201, `signup failed: ${JSON.stringify(signup.data)}`);
    const created = signup.data as AuthResponse;
    assert.equal(typeof created.token, "string");
    assert.equal(typeof created.refresh_token, "string", "signup must return a Supabase refresh_token");
    assert.equal(created.user.name, name);
    assert.equal(created.user.email, email);
    assert.equal(created.user.role, "fan", "client cannot self-assign admin");
    assert.match(created.user.id, /^[0-9a-f-]{36}$/i);
    createdUserId = created.user.id;
    createdAuthUserId = created.user.id;
    console.log("PASS signup returns real Supabase session with role=fan");

    // 2) Verify the token is a genuine Supabase Auth access token.
    const tokenCheck = await anon.auth.getUser(created.token);
    assert.equal(tokenCheck.error, null, `anon.getUser failed: ${tokenCheck.error?.message}`);
    assert.equal(tokenCheck.data.user?.id, created.user.id);
    assert.equal(tokenCheck.data.user?.email, email);
    console.log("PASS signup token verified by Supabase Auth (anon auth.getUser)");

    // 3) Verify Supabase Auth user (auth.users) and profile row (public.users).
    const authRes = await admin.auth.admin.getUserById(created.user.id);
    assert.equal(authRes.error, null, `getUserById failed: ${authRes.error?.message}`);
    assert.equal(authRes.data.user?.id, created.user.id);
    assert.equal(authRes.data.user?.email, email);
    assert.equal(authRes.data.user?.user_metadata?.name, name);
    console.log("PASS Supabase Auth user created (Authentication → Users) with matching UUID and name");

    const rowRes = await pool.query<{ id: string; name: string; email: string; role: string; password_hash: string | null }>(
      "select id, name, email, role, password_hash from public.users where id = $1",
      [created.user.id]
    );
    assert.equal(rowRes.rowCount, 1, "on_auth_user_created trigger must create the profile");
    const row = rowRes.rows[0];
    assert.equal(row.name, name);
    assert.equal(row.email, email);
    assert.equal(row.role, "fan");
    assert.equal(row.password_hash, null, "passwords are stored only in Supabase Auth");
    console.log("PASS trigger-created public.users profile (no duplicate password store)");

    // 4) /api/auth/session resolves the profile from a Supabase access token.
    const sessionRes = await post("/api/auth/session", {}, created.token);
    assert.equal(sessionRes.status, 200, `session failed: ${JSON.stringify(sessionRes.data)}`);
    assert.equal(sessionRes.data.user.id, created.user.id);
    assert.equal(sessionRes.data.user.email, email);
    assert.equal(sessionRes.data.user.role, "fan");
    assert.equal(sessionRes.data.token, created.token);
    console.log("PASS /api/auth/session resolves profile from Supabase token");

    // 5) Protected /api/me with Supabase token.
    const me = await get("/api/me", created.token);
    assert.equal(me.status, 200);
    assert.equal(me.data.user.id, created.user.id);
    assert.equal(me.data.user.email, email);
    assert.equal(me.data.user.role, "fan");
    const meNoAuth = await get("/api/me");
    assert.equal(meNoAuth.status, 401);
    console.log("PASS /api/me with Supabase token (200) and without token (401)");

    // 6) Direct browser Supabase signInWithPassword (used by /sign-in).
    const directSignIn = await anon.auth.signInWithPassword({ email, password });
    assert.equal(directSignIn.error, null, `anon signInWithPassword failed: ${directSignIn.error?.message}`);
    assert.ok(directSignIn.data.session?.access_token);
    const directSession = await post("/api/auth/session", {}, directSignIn.data.session.access_token);
    assert.equal(directSession.status, 200);
    assert.equal(directSession.data.user.id, created.user.id);
    console.log("PASS direct anon supabase.auth.signInWithPassword + /api/auth/session");

    // 7) Duplicate signup (case-insensitive via normalized email).
    const dup = await post("/api/auth/signup", { name, email: mixedCaseEmail, password });
    assert.equal(dup.status, 409);
    console.log("PASS duplicate signup rejected (409)");

    // 8) Login with mixed-case email and correct/wrong passwords.
    const login = await post("/api/auth/login", { email: mixedCaseEmail, password });
    assert.equal(login.status, 200);
    assert.equal((login.data as AuthResponse).user.id, created.user.id);
    assert.equal((login.data as AuthResponse).user.role, "fan");
    assert.equal(typeof (login.data as AuthResponse).refresh_token, "string");
    const loginTokenCheck = await anon.auth.getUser((login.data as AuthResponse).token);
    assert.equal(loginTokenCheck.error, null, "login must return a valid Supabase token");

    const badPassword = await post("/api/auth/login", { email, password: "WrongPassword123!" });
    assert.equal(badPassword.status, 401);
    const unknownEmail = await post("/api/auth/login", {
      email: `no_such_user_${suffix}@gmail.com`,
      password,
    });
    assert.equal(unknownEmail.status, 401);
    console.log("PASS login returns Supabase session (200) and rejects invalid credentials (401)");

    // 9) Validation errors.
    assert.equal((await post("/api/auth/signup", { name: "", email: "bad", password: "short" })).status, 400);
    assert.equal((await post("/api/auth/login", { email: "bad", password })).status, 400);
    console.log("PASS signup/login validation (400)");

    // 10) Supabase role-escalation trigger blocks PostgREST/authenticated JWT role changes.
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('request.jwt.claim.role', 'authenticated', true)");
      let blocked = false;
      try {
        await client.query("update public.users set role = 'admin' where id = $1", [created.user.id]);
      } catch (err) {
        blocked = (err as { code?: string }).code === "42501";
      }
      assert.equal(blocked, true, "role escalation trigger must reject authenticated role change");
    } finally {
      await client.query("rollback");
      client.release();
    }
    console.log("PASS Supabase role-escalation protection enforced on public.users");
  } finally {
    if (createdUserId) {
      await pool.query("delete from public.users where id = $1", [createdUserId]);
    }
    if (createdAuthUserId) {
      const { error: deleteErr } = await admin.auth.admin.deleteUser(createdAuthUserId);
      if (deleteErr) console.warn("[test:supabase-auth] auth user cleanup failed:", deleteErr.message);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }

  console.log("\nALL SUPABASE AUTH TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
