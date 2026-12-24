import http from "http";
import { createApp } from "./app";
import { env, validateEnv } from "./config/env";
import { assertDatabaseConnection } from "./db/pool";
import { createSocketServer } from "./socket";
import { setChatSocketServer } from "./routes/chat";
import { createRealtimeEngine } from "./realtime";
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

  server.listen(env.port, () => {
    console.log(`[server] Krikbuzz Live backend listening on http://localhost:${env.port}`);
    console.log(`[server] Health check: http://localhost:${env.port}/api/health`);
    console.log(`[server] Environment: ${env.nodeEnv}`);
    startDemoSimulator(io, {
      intervalMs: env.simulatorIntervalMs,
      onBall: (ball, matchId) => realtime.publishBall(matchId, ball),
    });
  });

  const shutdown = () => {
    console.log("[server] Shutting down...");
    stopDemoSimulator();
    void realtime.close();
    io.close();
    server.close(() => process.exit(0));
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

bootstrap().catch((error) => {
  console.error("[server] Failed to start:", error);
  process.exit(1);
});
