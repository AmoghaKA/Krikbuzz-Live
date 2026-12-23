/**
 * Smoke test for auth endpoints (no real database required).
 * Run: npm run test:auth
 */
import http from "http";
import assert from "assert/strict";

// Set env BEFORE loading modules that read env at import time.
process.env.DATABASE_URL = "postgres://mock:mock@localhost:5432/mock";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-32";

async function main() {
  const [{ pool }, { createApp }, { signAuthToken }] = await Promise.all([
    import("../src/db/pool"),
    import("../src/app"),
    import("../src/lib/jwt"),
  ]);

  type Row = Record<string, unknown>;
  const users: Row[] = [];

  function fakeQuery(text: string, params: unknown[] = []) {
    const sql = text.toLowerCase().replace(/\s+/g, " ").trim();

    if (sql.startsWith("select id from public.users where email = $1")) {
      const email = params[0];
      const found = users.filter((u) => u.email === email);
      return Promise.resolve({ rows: found, rowCount: found.length });
    }

    if (sql.startsWith("select id, name, email, password_hash, role from public.users where email = $1")) {
      const email = params[0];
      const found = users.filter((u) => u.email === email);
      return Promise.resolve({ rows: found, rowCount: found.length });
    }

    if (sql.startsWith("insert into public.users")) {
      const [name, email, password_hash, role = "fan"] = params;
      if (users.some((u) => u.email === email)) {
        const err = new Error("duplicate key") as Error & { code: string };
        err.code = "23505";
        return Promise.reject(err);
      }
      const row = { id: `user-${users.length + 1}`, name, email, password_hash, role };
      users.push(row);
      return Promise.resolve({
        rows: [{ id: row.id, name: row.name, email: row.email, role: row.role }],
        rowCount: 1,
      });
    }

    return Promise.resolve({ rows: [], rowCount: 0 });
  }

  // Monkeypatch pool.query
  (pool as unknown as { query: typeof fakeQuery }).query = fakeQuery as never;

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
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: (await res.json()) as any };
  };
  const get = async (path: string, token?: string) => {
    const res = await fetch(`${base}${path}`, {
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    });
    return { status: res.status, data: (await res.json()) as any };
  };

  // Signup success
  const signup = await post("/api/auth/signup", {
    email: "user@example.com",
    password: "password123",
    name: "John",
  });
  assert.equal(signup.status, 201);
  assert.equal(typeof signup.data.token, "string");
  assert.equal(signup.data.user.email, "user@example.com");
  assert.equal(signup.data.user.name, "John");
  assert.equal(signup.data.user.role, "fan");
  assert.ok(signup.data.user.id);
  console.log("PASS signup (201, token + user with role fan)");

  // Duplicate signup
  const dup = await post("/api/auth/signup", {
    email: "user@example.com",
    password: "password123",
    name: "John",
  });
  assert.equal(dup.status, 409);
  console.log("PASS duplicate signup (409)");

  // Signup validation
  const badSignup = await post("/api/auth/signup", { email: "bad", password: "short", name: "" });
  assert.equal(badSignup.status, 400);
  console.log("PASS signup validation (400)");

  // Login success
  const login = await post("/api/auth/login", {
    email: "user@example.com",
    password: "password123",
  });
  assert.equal(login.status, 200);
  assert.equal(typeof login.data.token, "string");
  assert.equal(login.data.user.email, "user@example.com");
  assert.equal(login.data.user.role, "fan");
  console.log("PASS login (200, token + user)");

  // Login wrong password
  const badLogin = await post("/api/auth/login", {
    email: "user@example.com",
    password: "wrongpass",
  });
  assert.equal(badLogin.status, 401);
  console.log("PASS invalid password (401)");

  // Protected route /api/me
  const me = await get("/api/me", login.data.token);
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, "user@example.com");
  assert.equal(me.data.user.role, "fan");
  console.log("PASS protected /api/me (200)");

  // Protected route without token
  const meNoAuth = await get("/api/me");
  assert.equal(meNoAuth.status, 401);
  console.log("PASS /api/me without token (401)");

  // Admin route forbidden for fan
  const adminAsFan = await get("/api/admin/ping", login.data.token);
  assert.equal(adminAsFan.status, 403);
  console.log("PASS admin route forbidden for fan (403)");

  // Admin route allowed for admin token
  const adminToken = signAuthToken({ sub: "admin-1", email: "admin@example.com", role: "admin", name: "Admin" });
  const adminOk = await get("/api/admin/ping", adminToken);
  assert.equal(adminOk.status, 200);
  assert.equal(adminOk.data.ok, true);
  console.log("PASS admin route allowed for admin (200)");

  // Client cannot assign admin role at signup
  const signupAdmin = await post("/api/auth/signup", {
    email: "hacker@example.com",
    password: "password123",
    name: "Hacker",
    role: "admin",
  });
  assert.equal(signupAdmin.status, 201);
  assert.equal(signupAdmin.data.user.role, "fan");
  console.log("PASS client role escalation ignored (role=fan)");

  // Health endpoint
  const health = await get("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.data, { status: "ok" });
  console.log("PASS health endpoint");

  server.close();
  console.log("\nALL AUTH SMOKE TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
