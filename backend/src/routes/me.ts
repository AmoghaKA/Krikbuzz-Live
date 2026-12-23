import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/auth";

export const meRouter = Router();

/**
 * GET /api/me
 * Protected route example: returns the authenticated user's identity from the JWT.
 */
meRouter.get("/me", requireAuth, (req: Request, res: Response) => {
  // req.user is set by requireAuth middleware.
  const user = req.user!;
  res.status(200).json({
    user: {
      id: user.sub,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});
