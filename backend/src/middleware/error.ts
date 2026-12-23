import type { NextFunction, Request, Response } from "express";

export interface HttpError extends Error {
  status?: number;
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(err: HttpError, _req: Request, res: Response, _next: NextFunction): void {
  const status = typeof err.status === "number" ? err.status : 500;
  const message = status >= 500 ? "Internal server error" : err.message;

  if (status >= 500) {
    console.error("[error]", err);
  }

  res.status(status).json({ error: message });
}
