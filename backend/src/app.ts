import cors from "cors";
import express, { type Request, type Response } from "express";
import { env } from "./config/env";
import { healthRouter } from "./routes/health";
import { authRouter } from "./routes/auth";
import { matchesRouter } from "./routes/matches";
import { predictionsRouter } from "./routes/predictions";
import { chatRouter } from "./routes/chat";
import { askRouter } from "./routes/ask";
import { meRouter } from "./routes/me";
import { adminRouter } from "./routes/admin";
import { errorHandler, notFoundHandler } from "./middleware/error";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get("/", (_req: Request, res: Response) => {
    res.status(200).json({
      name: "Krikbuzz Live API",
      status: "running",
    });
  });

  app.use("/api", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api", matchesRouter);
  app.use("/api", predictionsRouter);
  app.use("/api", chatRouter);
  app.use("/api", askRouter);
  app.use("/api", meRouter);
  app.use("/api/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
