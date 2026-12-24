/**
 * Realtime fan chat integration test.
 * Covers auth, validation, Gemini/server moderation (422), rate limiting (429),
 * PostgreSQL persistence, history, and Socket.IO broadcast to the match room.
 *
 * Run: npm run test:chat
 */
import assert from "assert/strict";
import http from "http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { createApp } from "../src/app";
import { pool } from "../src/db/pool";
import { createSocketServer } from "../src/socket";
import { setChatSocketServer } from "../src/routes/chat";
import { getSupabaseAdminClient } from "../src/lib/supabase";

interface ChatMessage {
  id: string;
  match_id: string;
  user_id: string;
  username: string;
  text: string;
  created_at: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be set");

  const matchRes = await pool.query<{ id: string; public_id: string }>(
    "select id, public_id from public.matches where public_id = 'demo' limit 1"
  );
  const match = matchRes.rows[0];
  assert.ok(match, "demo match must exist");

  const admin = getSupabaseAdminClient();
  assert.ok(admin, "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured");

  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const name = `Chat Tester ${suffix}`;
  const email = `chattest_${suffix}@gmail.com`;
  const password = "ChatTestPass123!";

  const createdAuthUserIds: string[] = [];
  const createChatUser = async (userName: string, userEmail: string) => {
    const { data, error } = await admin.auth.admin.createUser({
      email: userEmail,
      password,
      email_confirm: true,
      user_metadata: { name: userName },
    });
    if (error || !data.user?.id) throw new Error(`createUser failed: ${error?.message}`);
    createdAuthUserIds.push(data.user.id);
    const session = await admin.auth.signInWithPassword({ email: userEmail, password });
    if (session.error || !session.data.session) {
      throw new Error(`signInWithPassword failed: ${session.error?.message}`);
    }
    return { id: data.user.id, token: session.data.session.access_token };
  };

  const user1 = await createChatUser(name, email);
  const userId = user1.id;
  const token = user1.token;

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createSocketServer(httpServer);
  setChatSocketServer(io);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const post = (text: unknown, auth = headers) =>
    fetch(`${base}/api/matches/demo/chat`, {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ text }),
    });

  const received: ChatMessage[] = [];
  let socket: ClientSocket | null = null;
  try {
    // 1) Auth required
    const unauth = await post("Hello fans", { "Content-Type": "application/json" });
    assert.equal(unauth.status, 401);
    console.log("PASS unauthenticated chat blocked (401)");

    // 2) Validation
    for (const bad of ["", "x".repeat(241), 123, "<script>alert(1)</script>", "https://spam.example"]) {
      const res = await post(bad);
      assert.ok(res.status === 400 || res.status === 422, `expected rejection for ${JSON.stringify(bad)}, got ${res.status}`);
    }
    console.log("PASS validation & malicious input rejected");

    // Connect Socket.IO client to the match room
    socket = ioClient(base, { transports: ["websocket"] });
    const joined = new Promise<void>((resolve, reject) => {
      socket!.on("connect", () => {
        socket!.emit("chat:join", { matchId: "demo" }, (res: { error?: string }) => {
          if (res?.error) reject(new Error(res.error));
          else resolve();
        });
      });
      socket!.on("connect_error", reject);
    });
    socket.on("chat:message", (msg: ChatMessage) => received.push(msg));
    await joined;

    // 3) Moderation blocks abusive message before storing/broadcasting
    const abuse = await post("You are a fucking idiot");
    assert.equal(abuse.status, 422);
    await sleep(150);
    assert.equal(received.length, 0, "blocked message must not be broadcast");
    const dbBlocked = await pool.query(
      "select 1 from public.chat_messages where match_id = $1 and user_id = $2 and text = $3",
      [match.id, userId, "You are a fucking idiot"]
    );
    assert.equal(dbBlocked.rowCount, 0, "blocked message must not be persisted");
    console.log("PASS abusive message blocked by moderation (422), not stored or broadcast");

    // 4) Allowed message persisted + broadcast + history with username/timestamp
    const text = `What a fantastic six! ${suffix}`;
    const ok = await post(text);
    assert.equal(ok.status, 201);
    const created = (await ok.json()) as { message: ChatMessage };
    assert.equal(created.message.username, name);
    assert.equal(created.message.text, text);
    assert.ok(!Number.isNaN(new Date(created.message.created_at).getTime()), "valid timestamp");

    await sleep(200);
    assert.ok(received.some((m) => m.id === created.message.id), "broadcast received by match room");

    const history = await fetch(`${base}/api/matches/demo/chat?limit=100`);
    assert.equal(history.status, 200);
    const { messages } = (await history.json()) as { messages: ChatMessage[] };
    assert.ok(messages.some((m) => m.id === created.message.id && m.username === name));
    console.log("PASS allowed message persisted, broadcast, and returned in history");

    // 5) Rate limit: already consumed 3 slots (validation requests don't count? they do) -> wait for clean window
    // Use a second user for deterministic 5-per-10s test.
    const user2 = await createChatUser(`Rate Tester ${suffix}`, `ratetest_${suffix}@gmail.com`);
    const headers2 = { "Content-Type": "application/json", Authorization: `Bearer ${user2.token}` };
    for (let i = 0; i < 5; i++) {
      const r = await post(`Go India! message ${i} ${suffix}`, headers2);
      assert.equal(r.status, 201, `message ${i} should succeed`);
    }
    const limited = await post(`One too many ${suffix}`, headers2);
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("retry-after"), "Retry-After header present");
    console.log("PASS rate limit: 5 messages allowed, 6th rejected (429)");

    // 6) Other match isolation: rooms are match-specific
    const otherRoomReceived: ChatMessage[] = [];
    const socket2 = ioClient(base, { transports: ["websocket"] });
    await new Promise<void>((resolve) => socket2.on("connect", resolve));
    socket2.on("chat:message", (m: ChatMessage) => otherRoomReceived.push(m));
    // (no chat:join for demo)
    const ok2 = await post(`Room check ${suffix}`);
    assert.equal(ok2.status, 201);
    await sleep(200);
    assert.equal(otherRoomReceived.length, 0, "unjoined socket must not receive demo chat");
    socket2.disconnect();
    console.log("PASS chat room isolation");

  } finally {
    socket?.disconnect();
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await sleep(150);
    if (createdAuthUserIds.length > 0) {
      await pool.query("delete from public.users where id = any($1::uuid[])", [createdAuthUserIds]);
      for (const id of createdAuthUserIds) {
        await admin.auth.admin.deleteUser(id);
      }
    }
    await pool.end();
  }

  console.log("\nALL CHAT TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
