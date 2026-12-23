import { Router, type Request, type Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";

export const adminRouter = Router();

/**
 * GET /api/admin/ping
 * Protected + role-restricted route example (admin only).
 */
adminRouter.get("/ping", requireAuth, requireRole("admin"), (_req: Request, res: Response) => {
  res.status(200).json({
    ok: true,
    message: "Admin access granted",
  });
});
