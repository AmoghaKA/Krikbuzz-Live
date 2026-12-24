import { Router, type Request, type Response } from "express";
import type { Server as SocketIOServer } from "socket.io";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";
import { requireAuth } from "../middleware/auth";
import { chatRateLimiter } from "../lib/chat-rate-limit";
import { moderateChatMessage } from "../lib/chat-moderation";

export const chatRouter = Router();

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const CHAT_HISTORY_LIMIT = 100;

export interface ChatMessageRow {
  id: string;
  match_id: string;
  user_id: string;
  username: string;
  text: string;
  created_at: Date | string;
}

export interface BroadcastChatMessage {
  id: string;
  match_id: string;
  user_id: string;
  username: string;
  text: string;
  created_at: string;
}

let ioRef: SocketIOServer | null = null;

export function setChatSocketServer(io: SocketIOServer): void {
  ioRef = io;
}

function parseId(raw: string | string[] | undefined): string | null {
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return null;
  return id;
}

interface MatchRow {
  id: string;
  public_id: string;
}

async function resolveMatch(matchIdParam: string): Promise<MatchRow | null> {
  const res = await pool.query<MatchRow>(
    `select id, public_id from public.matches
     where public_id = $1 or id::text = $1
     limit 1`,
    [matchIdParam]
  );
  return res.rows[0] ?? null;
}

/**
 * GET /api/matches/:id/chat?limit=<n>
 * Public chat history for the match, oldest -> newest (for chronological display).
 */
chatRouter.get("/matches/:id/chat", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const matchIdParam = parseId(req.params.id);
    if (!matchIdParam) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    const match = await resolveMatch(matchIdParam);
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const rawLimit = typeof req.query.limit === "string" ? req.query.limit : String(CHAT_HISTORY_LIMIT);
    if (!/^\d{1,3}$/.test(rawLimit)) {
      res.status(400).json({ error: "Invalid 'limit': must be an integer between 1 and 100" });
      return;
    }
    const limit = Math.min(CHAT_HISTORY_LIMIT, Math.max(1, Number(rawLimit)));

    const result = await pool.query<ChatMessageRow>(
      `select c.id, c.match_id, c.user_id, u.name as username, c.text, c.created_at
       from public.chat_messages c
       join public.users u on u.id = c.user_id
       where c.match_id = $1
       order by c.created_at desc, c.id desc
       limit $2`,
      [match.id, limit]
    );

    res.status(200).json({ messages: result.rows.reverse() });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[chat] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[chat] history error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/matches/:id/chat
 * Body: { "text": "What a fantastic six!" }
 *
 * Security order:
 * 1. Authenticate user (JWT)
 * 2. Validate match + input + rate limit (5 / 10s per user)
 * 3. Gemini AI moderation + deterministic server-side rules
 * 4. Persist in PostgreSQL
 * 5. Broadcast to connected fans of the same match
 */
chatRouter.post("/matches/:id/chat", requireAuth, async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const matchIdParam = parseId(req.params.id);
    if (!matchIdParam) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    const body = req.body as { text?: unknown } | undefined;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ error: "Request body must be a JSON object" });
      return;
    }
    if (typeof body.text !== "string") {
      res.status(400).json({ error: "'text' must be a string" });
      return;
    }
    const text = body.text.trim();
    if (text.length === 0) {
      res.status(400).json({ error: "Message text cannot be empty" });
      return;
    }
    if (text.length > 240) {
      res.status(400).json({ error: "Message must be 240 characters or fewer" });
      return;
    }

    const userId = req.user!.sub;
    const rate = chatRateLimiter.consume(userId);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSeconds));
      res.status(429).json({
        error: "Too many messages. Maximum 5 messages per 10 seconds.",
        retry_after_seconds: rate.retryAfterSeconds,
      });
      return;
    }

    const match = await resolveMatch(matchIdParam);
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    // Moderation happens BEFORE storing or broadcasting.
    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      res.status(422).json({ error: moderation.reason ?? "Message rejected by moderation" });
      return;
    }

    const insertRes = await pool.query<ChatMessageRow>(
      `insert into public.chat_messages (match_id, user_id, text)
       values ($1, $2, $3)
       returning id, match_id, user_id, text, created_at`,
      [match.id, userId, text]
    );
    const row = insertRes.rows[0];
    const message: BroadcastChatMessage = {
      id: row.id,
      match_id: match.public_id,
      user_id: row.user_id,
      username: req.user!.name,
      text: row.text,
      created_at: new Date(row.created_at).toISOString(),
    };

    // Broadcast only after successful persistence to fans connected to this match.
    ioRef?.to(`match:${match.public_id}`).emit("chat:message", message);

    res.status(201).json({ message });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[chat] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[chat] send error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});
