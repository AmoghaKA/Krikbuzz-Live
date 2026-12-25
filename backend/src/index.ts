import http from "http";
import { createApp } from "./app";
import { env, validateEnv } from "./config/env";
import { assertDatabaseConnection, pool } from "./db/pool";
import { createSocketServer } from "./socket";
import { setChatSocketServer } from "./routes/chat";
import { createRealtimeEngine } from "./realtime";
import { createBallCommentaryWorker } from "./services/ball-commentary";
import { startDemoSimulator, stopDemoSimulator } from "./services/simulator";

async function bootstrap(): Promise<void> {
  validateEnv();
  await assertDatabaseConnection();

  const app = createApp();
  const server = http.createServer(app);
  const io = createSocketServer(server);
  setChatSocketServer(io);
  const realtime = createRealtimeEngine(server);

  // Make realtime handles accessible to routes later if needed.
  app.set("io", io);
  app.set("realtime", realtime);

  // AI commentary runs in its own background worker, never in the ball pipeline.
  const commentaryWorker = createBallCommentaryWorker({
    onCommentary: (entry) => {
      try {
        io.to(`match:${entry.match_id}`).emit("commentary", {
          match_id: entry.match_id,
          commentary: entry,
        });
      } catch (err) {
        console.warn("[commentary] broadcast failed:", err instanceof Error ? err.message : err);
      }
    },
  });

  server.listen(env.port, "0.0.0.0", () => {
    console.log(`[server] Krikbuzz Live backend listening on 0.0.0.0:${env.port} (${env.nodeEnv})`);
    console.log(`[server] Health check: /api/health`);
    startDemoSimulator(io, {
      intervalMs: env.simulatorIntervalMs,
      onBall: (ball, matchId) => {
        realtime.publishBall(matchId, ball);
        // Defer to the next event-loop turn so ball broadcast is never delayed.
        setImmediate(() => commentaryWorker.enqueue(ball, matchId));
      },
    });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received, shutting down...`);
    stopDemoSimulator();
    void realtime.close();
    io.close();
    void commentaryWorker.close()
      .catch(() => undefined)
      .finally(() => {
        server.close(() => {
          void pool.end().catch(() => undefined).finally(() => process.exit(0));
        });
      });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    console.error("[server] unhandled rejection:", reason);
  });
  process.on("uncaughtException", (err) => {
    console.error("[server] uncaught exception:", err);
  });
}

bootstrap().catch((error) => {
  console.error("[server] Failed to start:", error);
  process.exit(1);
});

