# AI Usage

This document describes where AI is used in Krikbuzz Live, what data is sent to the model, and the safety/grounding controls applied.

## Provider / SDK

- **Provider**: Google Gemini (via `@google/generative-ai`)
- **Backend configuration**:
  - `GEMINI_API_KEY` (optional)
  - `GEMINI_MODEL` (default: `gemini-2.0-flash`)
- **Code**: `backend/src/lib/gemini.ts`

If Gemini is not configured or a call fails, the system uses deterministic/local fallbacks (no crash, no invented match stats).

## 1) AI ball commentary (async worker)

**Purpose**: generate a short one-line commentary for a stored ball event.

**Flow**:
1. Simulator persists a ball to PostgreSQL and broadcasts it.
2. Ball is enqueued to `BallCommentaryWorker` (`backend/src/services/ball-commentary.ts`).
3. Worker calls Gemini (`generateBallCommentary` in `backend/src/lib/commentary.ts`) with a structured prompt containing match/ball context.
4. Output is sanitized (`sanitizeCommentary`): rejects empty/long output, digits, percentages, and stat-like wording.
5. On invalid AI output or error, worker retries with backoff and eventually stores a deterministic fallback commentary.
6. Commentary is stored in `public.ball_commentary` and emitted as a Socket.IO `commentary` event.

**Safety/quality controls**:
- AI runs off the critical ball-ingestion path (bounded queue, async worker).
- Sanitizer blocks numeric/stat hallucinations in commentary text.
- Fallback commentary is deterministic and template-based.
- Duplicate generation is avoided (`ball_commentary.ball_id` unique; worker checks existing rows).

## 2) Ask the Match (grounded Q&A)

**Purpose**: answer match-stat questions using database facts only.

**Flow** (`backend/src/routes/ask.ts`, `backend/src/services/match-stats.ts`, `backend/src/lib/ask-the-match.ts`):
1. Backend loads verified facts from PostgreSQL (scoreboard aggregates, totals, top scorer, current over, recent deliveries).
2. Question is classified into supported intents (`total_runs`, `top_scorer`, `run_rate`, `total_wickets`, `current_over`, `team_scores`) or rejected as unsupported.
3. A deterministic verified answer is built from DB facts.
4. Gemini may be asked to rephrase the verified answer **using only provided facts**.
5. `verifyGeminiAnswer` accepts Gemini output only when all numbers and capitalized proper nouns in the candidate appear in the verified fact set; otherwise the deterministic answer is returned.

**Safety/grounding controls**:
- No direct "answer from model memory" path.
- Unsupported/out-of-scope questions are refused.
- Gemini never receives raw DB credentials and is not asked to compute stats.
- Numeric/name hallucinations are rejected by post-verification.

## 3) Chat moderation

**Purpose**: block abusive/spam/unsafe chat before persistence and broadcast.

**Flow** (`backend/src/lib/chat-moderation.ts`):
1. Hard server-side rules run first (length, control chars, markup/links, obvious profanity/spam patterns).
2. Gemini moderation (if configured) can further restrict messages.
3. If Gemini is unavailable, local hard rules still apply.

**Safety controls**:
- Moderation happens before storing in `public.chat_messages` and before Socket.IO broadcast.
- API returns `422` for blocked messages.
- Rate limiting (`5 messages / 10 seconds / user`) is enforced separately (`429`).

## Data handling notes

- Prompts include only the minimum match/ball/chat context needed for the feature.
- No secrets (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, JWT secrets) are sent to Gemini.
- AI outputs are treated as untrusted and validated/sanitized before use.

## Limitations

- Gemini quality/availability depends on network/quota/key validity.
- Commentary is intentionally constrained and may fall back to templated text.
- Ask-the-Match only supports a fixed set of stat intents by design (to prevent hallucinated answers).
