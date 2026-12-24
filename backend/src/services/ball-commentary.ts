import { pool } from "../db/pool";
import {
  generateFallbackCommentary,
  generateGeminiCommentary,
  sanitizeCommentaryLine,
  type CommentaryBallInput,
  type CommentarySource,
} from "../lib/commentary-generator";

export interface CommentaryBallRecord extends CommentaryBallInput {
  id: string;
  seq: number;
}

export interface PersistedCommentary {
  ball_id: string;
  seq: number;
  match_id: string;
  text: string;
  source: CommentarySource;
  attempts: number;
}

export interface BallCommentaryWorkerOptions {
  generate?: (ball: CommentaryBallRecord) => Promise<string | null>;
  fallback?: (ball: CommentaryBallRecord) => string;
  persist?: (entry: PersistedCommentary) => Promise<void>;
  onCommentary?: (entry: PersistedCommentary) => void;
  maxAttempts?: number;
  retryDelaysMs?: number[];
  generateTimeoutMs?: number;
  queueLimit?: number;
  concurrency?: number;
}

interface CommentaryTask {
  ball: CommentaryBallRecord;
  matchPublicId: string;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAYS_MS = [300, 1200, 3000];
const DEFAULT_GENERATE_TIMEOUT_MS = 6000;
const DEFAULT_QUEUE_LIMIT = 100;
const DEFAULT_CONCURRENCY = 2;

/** Persists one sanitized commentary line per ball (idempotent on ball_id). */
export async function persistBallCommentary(entry: PersistedCommentary): Promise<void> {
  await pool.query(
    `insert into public.ball_commentary (ball_id, text, source, attempts)
     values ($1, $2, $3, $4)
     on conflict (ball_id) do update
       set text = excluded.text,
           source = excluded.source,
           attempts = excluded.attempts`,
    [entry.ball_id, entry.text, entry.source, entry.attempts]
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/**
 * Background commentary worker, completely decoupled from the simulator tick,
 * scoreboard computation, and WebSocket ball broadcast.
 *
 * enqueue() is synchronous and O(1); all Gemini calls, retries, and DB writes
 * happen off the critical path with bounded queue size and bounded attempts.
 */
export class BallCommentaryWorker {
  private readonly queue: CommentaryTask[] = [];
  private readonly generate: (ball: CommentaryBallRecord) => Promise<string | null>;
  private readonly fallback: (ball: CommentaryBallRecord) => string;
  private readonly persist: (entry: PersistedCommentary) => Promise<void>;
  private readonly onCommentary?: (entry: PersistedCommentary) => void;
  private readonly maxAttempts: number;
  private readonly retryDelaysMs: number[];
  private readonly generateTimeoutMs: number;
  private readonly queueLimit: number;
  private readonly concurrency: number;
  private active = 0;
  private closed = false;
  private idleWaiters: Array<() => void> = [];
  private dropped = 0;

  constructor(options: BallCommentaryWorkerOptions = {}) {
    this.generate = options.generate ?? generateGeminiCommentary;
    this.fallback = options.fallback ?? generateFallbackCommentary;
    this.persist = options.persist ?? persistBallCommentary;
    this.onCommentary = options.onCommentary;
    this.maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
    this.retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
    this.generateTimeoutMs = options.generateTimeoutMs ?? DEFAULT_GENERATE_TIMEOUT_MS;
    this.queueLimit = Math.max(1, options.queueLimit ?? DEFAULT_QUEUE_LIMIT);
    this.concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);
  }

  get stats() {
    return {
      queued: this.queue.length,
      active: this.active,
      dropped: this.dropped,
    };
  }

  /** Non-blocking: returns immediately without awaiting Gemini or PostgreSQL. */
  enqueue(ball: CommentaryBallRecord, matchPublicId: string): void {
    if (this.closed) return;
    if (this.queue.length >= this.queueLimit) {
      this.queue.shift();
      this.dropped++;
      console.warn("[commentary] queue full; dropping oldest pending delivery");
    }
    this.queue.push({ ball, matchPublicId });
    this.drain();
  }

  /** Resolves once all queued/in-flight commentary jobs have finished. */
  waitForIdle(): Promise<void> {
    if (this.queue.length === 0 && this.active === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.waitForIdle();
  }

  private notifyIdle(): void {
    if (this.queue.length === 0 && this.active === 0) {
      const waiters = this.idleWaiters;
      this.idleWaiters = [];
      for (const resolve of waiters) resolve();
    }
  }

  private drain(): void {
    while (!this.closed && this.active < this.concurrency && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.active++;
      void this.process(task).finally(() => {
        this.active--;
        this.notifyIdle();
        this.drain();
      });
    }
  }

  private async process(task: CommentaryTask): Promise<void> {
    let text: string | null = null;
    let attempts = 0;

    while (attempts < this.maxAttempts) {
      attempts++;
      try {
        const candidate = await withTimeout(
          this.generate(task.ball),
          this.generateTimeoutMs,
          "Gemini commentary"
        );
        const clean = sanitizeCommentaryLine(candidate ?? "");
        if (clean) {
          text = clean;
          break;
        }
        console.warn(`[commentary] unusable Gemini output for ball ${task.ball.id} (attempt ${attempts})`);
      } catch (err) {
        console.warn(
          `[commentary] generation failed for ball ${task.ball.id} (attempt ${attempts}/${this.maxAttempts}):`,
          err instanceof Error ? err.message : err
        );
      }

      if (attempts < this.maxAttempts) {
        const backoff = this.retryDelaysMs[attempts - 1] ?? this.retryDelaysMs[this.retryDelaysMs.length - 1] ?? 0;
        if (backoff > 0) await delay(backoff);
      }
    }

    const entry: PersistedCommentary = {
      ball_id: task.ball.id,
      seq: task.ball.seq,
      match_id: task.matchPublicId,
      text: text ?? this.fallback(task.ball),
      source: text ? "gemini" : "fallback",
      attempts,
    };

    try {
      await this.persist(entry);
      this.onCommentary?.(entry);
    } catch (err) {
      console.error("[commentary] failed to persist commentary:", err instanceof Error ? err.message : err);
    }
  }
}

export function createBallCommentaryWorker(
  options: BallCommentaryWorkerOptions = {}
): BallCommentaryWorker {
  return new BallCommentaryWorker(options);
}
