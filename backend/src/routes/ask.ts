import { Router, type Request, type Response } from "express";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { isDbUnavailableError } from "../lib/db-errors";
import {
  answerAskTheMatch,
  ASK_MAX_QUESTION_LENGTH,
  type VerifiedMatchFacts,
} from "../lib/ask-the-match";
import type { MatchRow } from "../lib/match-scoreboard";
import { loadVerifiedMatchFacts } from "../services/match-stats";

export const askRouter = Router();

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * POST /api/matches/:id/ask
 * Body: { "question": "Who is the top scorer?" }
 * Response: { "answer": "..." }
 *
 * All statistics come from PostgreSQL; Gemini only rephrases verified facts
 * and its output is strictly checked for invented numbers or names.
 */
askRouter.post("/matches/:id/ask", async (req: Request, res: Response) => {
  try {
    if (!env.databaseUrl) {
      res.status(503).json({ error: "Database is not configured. Set DATABASE_URL." });
      return;
    }

    const rawId = req.params.id;
    const matchIdParam = Array.isArray(rawId) ? rawId[0] : rawId;
    if (typeof matchIdParam !== "string" || !ID_PATTERN.test(matchIdParam)) {
      res.status(400).json({ error: "Invalid match ID" });
      return;
    }

    const question = req.body?.question;
    if (typeof question !== "string" || question.trim().length === 0) {
      res.status(400).json({ error: "Question is required" });
      return;
    }
    if (question.trim().length > ASK_MAX_QUESTION_LENGTH) {
      res.status(400).json({ error: `Question must be ${ASK_MAX_QUESTION_LENGTH} characters or fewer` });
      return;
    }

    const matchResult = await pool.query<MatchRow>(
      `select id, public_id, team1, team2, status, current_innings, created_at
       from public.matches
       where public_id = $1 or id::text = $1
       limit 1`,
      [matchIdParam]
    );
    const match = matchResult.rows[0];
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const client = await pool.connect();
    let answer: string;
    try {
      const facts: VerifiedMatchFacts = await loadVerifiedMatchFacts(client, match);
      answer = await answerAskTheMatch(question, facts);
    } finally {
      client.release();
    }
    res.status(200).json({ answer });
  } catch (err) {
    if (isDbUnavailableError(err)) {
      console.error("[ask] DB unavailable:", err);
      res.status(503).json({ error: "Database unavailable. Check DATABASE_URL." });
      return;
    }
    console.error("[ask] error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});
