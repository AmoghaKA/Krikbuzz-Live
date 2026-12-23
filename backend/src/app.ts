import cors from "cors";
import express, { type Request, type Response } from "express";
import { env } from "./config/env";
import { healthRouter } from "./routes/health";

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

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}
