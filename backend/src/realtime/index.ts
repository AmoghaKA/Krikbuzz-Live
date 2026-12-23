import type { IncomingMessage, Server as HttpServer } from "http";
import type { Duplex } from "stream";
import { WebSocket, WebSocketServer } from "ws";
import { pool } from "../db/pool";

export interface BallRecord {
  id: string;
  match_id: string;
  seq: number;
  innings: number;
  over_number: number;
  ball_number: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number;
  is_legal: boolean;
  event_type: string;
  created_at: Date | string;
}

export interface BallMessage {
  type: "ball";
  seq: number;
  ball: BallRecord;
}

export interface ErrorMessage {
  type: "error";
  message: string;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_SEQ = 2147483647; // public.balls.seq is PostgreSQL integer
const REPLAY_BATCH_SIZE = 500;
const CACHE_LIMIT = 5000; // recent deliveries cached per match for fan-out / gap healing
const MAX_BUFFERED_BYTES = 4 * 1024 * 1024;

interface Client {
  ws: WebSocket;
  /** Next sequence number this client expects; starts at since + 1. */
  nextSeq: number;
  closed: boolean;
}

interface MatchRowLite {
  id: string;
  public_id: string;
}

function sendFrame(ws: WebSocket, payload: BallMessage | ErrorMessage): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState !== WebSocket.OPEN) {
      reject(new Error("WebSocket is not open"));
      return;
    }
    ws.send(JSON.stringify(payload), (err) => (err ? reject(err) : resolve()));
  });
}

async function fetchBallsAfter(matchDbId: string, since: number, limit: number): Promise<BallRecord[]> {
  const res = await pool.query<BallRecord>(
    `select id, match_id, seq, innings, over_number, ball_number,
            batsman, bowler, runs, extras, wickets, is_legal, event_type, created_at
     from public.balls
     where match_id = $1 and seq > $2
     order by seq asc
     limit $3`,
    [matchDbId, since, limit]
  );
  return res.rows;
}

/**
 * Per-match single-writer queue that serializes historical replay and live
 * broadcasts. The simulator publishes only after PostgreSQL COMMIT and `seq`
 * is strictly increasing, so queue order equals commit/seq order.
 *
 * A shared per-match cache serves both replay and gap healing, so 50+ fans
 * trigger at most one DB query per delivery instead of one per client.
 *
 * Per-client guarantees:
 * - replay of all committed balls > since in ascending seq order
 * - replay completes before the client is switched to live delivery
 * - no missing or duplicated seq across the replay -> live transition
 */
export class MatchChannel {
  readonly publicId: string;
  readonly dbId: string;
  private readonly clients = new Set<Client>(); // live clients (replay complete)
  private readonly allClients = new Set<Client>(); // includes clients still replaying
  private readonly cache = new Map<number, BallRecord>();
  private cachedMaxSeq = 0;
  private cacheLowSeq = 1;
  private initialized = false;
  private queue: Promise<void> = Promise.resolve();

  constructor(publicId: string, dbId: string) {
    this.publicId = publicId;
    this.dbId = dbId;
  }

  get clientCount(): number {
    return this.clients.size;
  }

  /** Enqueue replay of missed deliveries (> since) from PostgreSQL, then go live. */
  subscribe(ws: WebSocket, since: number): Client {
    const client: Client = { ws, nextSeq: since + 1, closed: false };
    this.allClients.add(client);
    this.enqueue(async () => {
      if (client.closed) return;
      try {
        // One initial DB refresh; subsequent subscribes reuse the shared cache
        // kept fresh by publish/gap-healing tasks.
        if (!this.initialized || this.cachedMaxSeq <= since) {
          await this.refreshCache();
        }
        if (client.closed) return;

        // Old deliveries evicted from cache are replayed straight from PostgreSQL.
        if (since + 1 < this.cacheLowSeq) {
          await this.replayRange(client, since, Math.min(this.cacheLowSeq - 1, this.cachedMaxSeq));
        }
        if (client.closed) return;

        // Contiguous replay from the shared cache, ascending seq order.
        for (let seq = Math.max(since + 1, client.nextSeq, this.cacheLowSeq); seq <= this.cachedMaxSeq; seq++) {
          if (client.closed) return;
          const row = this.cache.get(seq);
          if (row) await this.sendBall(client, row);
        }
      } catch (err) {
        console.error(`[ws] replay failed for match ${this.publicId}:`, err instanceof Error ? err.message : err);
        this.removeClient(client);
        try { await sendFrame(ws, { type: "error", message: "Replay failed" }); } catch { /* ignore */ }
        ws.close(1011, "Replay failed");
        return;
      }
      if (client.closed) return;
      // Replay complete: client now receives subsequent live ball tasks from this queue.
      this.clients.add(client);
    });
    return client;
  }

  /** Enqueue a live delivery for all subscribed fans of this match. */
  publish(ball: BallRecord): void {
    this.enqueue(async () => {
      // Fill every seq up to this delivery with a single shared DB query before
      // advancing cachedMaxSeq; another backend process may have committed
      // intermediate deliveries that this process never published.
      await this.syncCacheTo(ball.seq);
      this.cache.set(ball.seq, ball);
      if (ball.seq > this.cachedMaxSeq) this.cachedMaxSeq = ball.seq;
      this.evictCache();

      const active = [...this.clients];
      await Promise.all(
        active.map(async (client) => {
          try {
            for (let seq = client.nextSeq; seq <= ball.seq; seq++) {
              const row = this.cache.get(seq);
              if (row) await this.sendBall(client, row);
            }
          } catch (err) {
            console.warn(`[ws] dropping client for match ${this.publicId}:`, err instanceof Error ? err.message : err);
            this.removeClient(client);
            try { client.ws.close(1011, "Delivery failed"); } catch { /* ignore */ }
          }
        })
      );
    });
  }

  removeClient(client: Client): void {
    client.closed = true;
    this.clients.delete(client);
    this.allClients.delete(client);
  }

  closeAll(): void {
    for (const client of [...this.allClients]) {
      this.removeClient(client);
      try { client.ws.terminate(); } catch { /* ignore */ }
    }
  }

  private enqueue(task: () => Promise<void>): void {
    this.queue = this.queue
      .then(task, task)
      .catch((err) => {
        console.error(`[ws] queue task error (${this.publicId}):`, err instanceof Error ? err.message : err);
      });
  }

  /** Bring the shared cache up to the newest committed delivery in PostgreSQL. */
  private async refreshCache(): Promise<void> {
    const res = await pool.query<{ max_seq: number }>(
      "select coalesce(max(seq), 0)::int as max_seq from public.balls where match_id = $1",
      [this.dbId]
    );
    await this.syncCacheTo(res.rows[0].max_seq);
    this.initialized = true;
  }

  /** Fill every seq in (cachedMaxSeq, targetSeq] with one batched DB read per chunk. */
  private async syncCacheTo(targetSeq: number): Promise<void> {
    while (this.cachedMaxSeq < targetSeq) {
      const rows = await fetchBallsAfter(
        this.dbId,
        this.cachedMaxSeq,
        Math.min(REPLAY_BATCH_SIZE, targetSeq - this.cachedMaxSeq)
      );
      if (rows.length === 0) break;
      for (const row of rows) this.cache.set(row.seq, row);
      this.cachedMaxSeq = rows[rows.length - 1].seq;
    }
    this.evictCache();
  }

  private evictCache(): void {
    this.cacheLowSeq = Math.max(1, this.cachedMaxSeq - CACHE_LIMIT + 1);
    for (const seq of this.cache.keys()) {
      if (seq < this.cacheLowSeq) this.cache.delete(seq);
    }
  }

  /** Replay committed balls with seq in (since, upToExclusive) from PostgreSQL. */
  private async replayRange(client: Client, since: number, upToExclusive: number): Promise<void> {
    let cursor = since;
    while (!client.closed) {
      const batch = await fetchBallsAfter(this.dbId, cursor, REPLAY_BATCH_SIZE);
      if (batch.length === 0) break;
      for (const row of batch) {
        if (client.closed) return;
        if (row.seq >= upToExclusive) return;
        this.cache.set(row.seq, row);
        await this.sendBall(client, row);
      }
      cursor = batch[batch.length - 1].seq;
      if (batch.length < REPLAY_BATCH_SIZE) break;
    }
    if (cursor > this.cachedMaxSeq) this.cachedMaxSeq = cursor;
    this.evictCache();
  }

  private async sendBall(client: Client, ball: BallRecord): Promise<void> {
    if (client.closed || ball.seq < client.nextSeq) return;
    if (client.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      throw new Error("Client backpressure limit exceeded");
    }
    const message: BallMessage = { type: "ball", seq: ball.seq, ball };
    await sendFrame(client.ws, message);
    client.nextSeq = ball.seq + 1;
  }
}

export interface RealtimeEngine {
  publishBall(matchId: string, ball: BallRecord): void;
  getChannel(matchId: string): MatchChannel | undefined;
  close(): Promise<void>;
}

/**
 * Native WebSocket endpoint: /ws?matchId=<id>&since=<seq>
 * Coexists with Socket.IO on the same HTTP server (/socket.io/ upgrades untouched).
 */
export function createRealtimeEngine(httpServer: HttpServer): RealtimeEngine {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const channels = new Map<string, MatchChannel>(); // public_id or UUID -> channel
  const matchCache = new Map<string, MatchRowLite>(); // avoids a DB hit on every upgrade

  const getOrCreateChannel = (match: MatchRowLite): MatchChannel => {
    let channel = channels.get(match.public_id);
    if (!channel) {
      channel = new MatchChannel(match.public_id, match.id);
      channels.set(match.public_id, channel);
      channels.set(match.id, channel);
    }
    return channel;
  };

  const rejectUpgrade = (socket: Duplex, status: number, reason: string): void => {
    const body = JSON.stringify({ type: "error", message: reason });
    socket.write(
      `HTTP/1.1 ${status} ${reason}\r\n` +
      "Connection: close\r\n" +
      "Content-Type: application/json\r\n" +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      "\r\n" +
      body,
      () => socket.destroy()
    );
  };

  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer): void => {
    let url: URL;
    try {
      url = new URL(req.url ?? "", "http://localhost");
    } catch {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }
    if (url.pathname !== "/ws") return; // let Socket.IO handle /socket.io/ upgrades

    void (async () => {
      const matchId = url.searchParams.get("matchId") ?? "";
      const sinceRaw = url.searchParams.get("since") ?? "0";
      if (!ID_PATTERN.test(matchId)) {
        rejectUpgrade(socket, 400, "Invalid matchId");
        return;
      }
      if (!/^\d{1,10}$/.test(sinceRaw) || Number(sinceRaw) > MAX_SEQ) {
        rejectUpgrade(socket, 400, "Invalid since");
        return;
      }
      const since = Number(sinceRaw);

      try {
        let match = matchCache.get(matchId);
        if (!match) {
          const res = await pool.query<MatchRowLite>(
            `select id, public_id from public.matches
             where public_id = $1 or id::text = $1
             limit 1`,
            [matchId]
          );
          match = res.rows[0];
          if (!match) {
            rejectUpgrade(socket, 404, "Match not found");
            return;
          }
          matchCache.set(match.public_id, match);
          matchCache.set(match.id, match);
        }

        wss.handleUpgrade(req, socket, head, (ws) => {
          const channel = getOrCreateChannel(match);
          const client = channel.subscribe(ws, since);
          ws.on("close", () => channel.removeClient(client));
          ws.on("error", (err) => {
            console.warn(`[ws] socket error (${channel.publicId}):`, err.message);
            channel.removeClient(client);
            try { ws.terminate(); } catch { /* ignore */ }
          });
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error("[ws] upgrade error:", message);
        rejectUpgrade(socket, 503, "Service Unavailable");
      }
    })();
  };

  httpServer.on("upgrade", onUpgrade);
  console.log('[ws] native WebSocket endpoint ready at /ws?matchId=<id>&since=<seq>');

  return {
    publishBall(matchId: string, ball: BallRecord): void {
      const channel = channels.get(matchId) ?? channels.get(ball.match_id);
      if (channel) channel.publish(ball);
    },
    getChannel(matchId: string): MatchChannel | undefined {
      return channels.get(matchId);
    },
    async close(): Promise<void> {
      httpServer.off("upgrade", onUpgrade);
      for (const channel of new Set(channels.values())) channel.closeAll();
      for (const ws of wss.clients) {
        try { ws.terminate(); } catch { /* ignore */ }
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    },
  };
}
