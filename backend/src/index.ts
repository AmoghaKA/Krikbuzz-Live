import http from "http";
import { createApp } from "./app";
import { env, validateEnv } from "./config/env";
import { assertDatabaseConnection } from "./db/pool";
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
        io.emit("commentary", entry);
      } catch (err) {
        console.warn("[commentary] broadcast failed:", err instanceof Error ? err.message : err);
      }
    },
  });

  server.listen(env.port, () => {
    console.log(`[server] Krikbuzz Live backend listening on http://localhost:${env.port}`);
    console.log(`[server] Health check: http://localhost:${env.port}/api/health`);
    console.log(`[server] Environment: ${env.nodeEnv}`);
    startDemoSimulator(io, {
      intervalMs: env.simulatorIntervalMs,
      onBall: (ball, matchId) => {
        realtime.publishBall(matchId, ball);
        // Defer to the next event-loop turn so ball broadcast is never delayed.
        setImmediate(() => commentaryWorker.enqueue(ball, matchId));
      },
    });
  });

  const shutdown = () => {
    console.log("[server] Shutting down...");
    stopDemoSimulator();
    void realtime.close();
    io.close();
    void commentaryWorker.close().finally(() => server.close(() => process.exit(0)));
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

bootstrap().catch((error) => {
  console.error("[server] Failed to start:", error);
  process.exit(1);
});
