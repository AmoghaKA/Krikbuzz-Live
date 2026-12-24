import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import { env } from "../config/env";
import { pool } from "../db/pool";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function createSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin,
      methods: ["GET", "POST"],
      credentials: true,
    },
    // Socket.IO uses WebSocket transport with HTTP long-polling fallback by default.
    // Explicitly listing transports keeps WebSocket compatibility clear.
    transports: ["websocket", "polling"],
  });

  io.on("connection", (socket: Socket) => {
    console.log(`[socket] client connected: ${socket.id}`);

    // Fans join a match-specific room for chat broadcasts.
    socket.on("chat:join", async (payload: unknown, ack?: (res: { ok?: boolean; error?: string }) => void) => {
      const matchId =
        typeof payload === "string"
          ? payload
          : payload && typeof payload === "object" && "matchId" in payload
            ? (payload as { matchId?: unknown }).matchId
            : undefined;

      if (typeof matchId !== "string" || !ID_PATTERN.test(matchId)) {
        socket.emit("chat:error", { error: "Invalid matchId" });
        ack?.({ error: "Invalid matchId" });
        return;
      }

      try {
        const res = await pool.query<{ public_id: string }>(
          `select public_id from public.matches
           where public_id = $1 or id::text = $1
           limit 1`,
          [matchId]
        );
        const publicId = res.rows[0]?.public_id;
        if (!publicId) {
          socket.emit("chat:error", { error: "Match not found" });
          ack?.({ error: "Match not found" });
          return;
        }
        await socket.join(`match:${publicId}`);
        ack?.({ ok: true });
      } catch (err) {
        console.error("[socket] chat:join error:", err instanceof Error ? err.message : err);
        socket.emit("chat:error", { error: "Could not join chat" });
        ack?.({ error: "Could not join chat" });
      }
    });

    socket.on("chat:leave", (payload: unknown) => {
      const matchId =
        typeof payload === "string"
          ? payload
          : payload && typeof payload === "object" && "matchId" in payload
            ? (payload as { matchId?: unknown }).matchId
            : undefined;
      if (typeof matchId === "string" && ID_PATTERN.test(matchId)) {
        void socket.leave(`match:${matchId}`);
      }
    });

    socket.on("disconnect", (reason) => {
      console.log(`[socket] client disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
}
