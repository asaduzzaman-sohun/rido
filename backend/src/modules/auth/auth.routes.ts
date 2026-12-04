import { Router } from "express";
import { authenticate } from "../../core/middleware/auth.middleware";
import { createAuthRateLimiter } from "../../core/middleware/rateLimit";
import { noopRealtime, type RealtimeNotifier } from "../../core/realtime/socket";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.schema";
import { AuthService } from "./auth.service";

export interface AuthRoutesOptions {
  realtime?: RealtimeNotifier;
  enableRateLimit?: boolean;
  rateLimitWindowMs?: number;
  authRateLimitMax?: number;
}

export function createAuthRoutes(options: AuthRoutesOptions = {}) {
  const router = Router();
  const service = new AuthService(options.realtime ?? noopRealtime);
  const enableRateLimit =
    options.enableRateLimit ?? process.env.NODE_ENV !== "test";
  const windowMs = options.rateLimitWindowMs ?? 15 * 60 * 1000;
  const authLimit = options.authRateLimitMax ?? 20;

  if (enableRateLimit) {
    router.use("/auth", createAuthRateLimiter(windowMs, authLimit));
  }

  router.post("/auth/register", async (req, res) => {
    const input = registerSchema.parse(req.body);
    res.status(201).json(await service.register(input));
  });

  router.post("/auth/login", async (req, res) => {
    const input = loginSchema.parse(req.body);
    res.json(await service.login(input));
  });

  router.post("/auth/logout", authenticate, async (req, res) => {
    res.json(await service.logout(req.account));
  });

  router.post("/auth/forgot-password", async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body);
    res.json(await service.forgotPassword(email));
  });

  router.post("/auth/reset-password", async (req, res) => {
    const input = resetPasswordSchema.parse(req.body);
    res.json(await service.resetPassword(input));
  });

  return router;
}
