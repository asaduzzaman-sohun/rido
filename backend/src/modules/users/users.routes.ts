import { Router } from "express";
import {
  authenticate,
  requireActive,
  requireRole,
} from "../../core/middleware/auth.middleware";
import { createPasswordRateLimiter } from "../../core/middleware/rateLimit";
import { noopRealtime, type RealtimeNotifier } from "../../core/realtime/socket";
import { objectIdSchema } from "../../core/validation/common.schema";
import {
  availabilitySchema,
  kycUpdateSchema,
  locationUpdateSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  reviewsQuerySchema,
} from "./users.schema";
import { UsersService } from "./users.service";

export interface UsersRoutesOptions {
  realtime?: RealtimeNotifier;
  enableRateLimit?: boolean;
  rateLimitWindowMs?: number;
  authRateLimitMax?: number;
}

export function createUsersRoutes(options: UsersRoutesOptions = {}) {
  const router = Router();
  const service = new UsersService(options.realtime ?? noopRealtime);
  const enableRateLimit =
    options.enableRateLimit ?? process.env.NODE_ENV !== "test";
  const windowMs = options.rateLimitWindowMs ?? 15 * 60 * 1000;
  const authLimit = options.authRateLimitMax ?? 20;

  router.use("/me", authenticate);

  router.get("/me", (req, res) => {
    res.json(service.getMe(req.account));
  });

  router.patch("/me/kyc", requireRole("driver"), async (req, res) => {
    const input = kycUpdateSchema.parse(req.body);
    res.json(await service.submitDriverKyc(req.account, input));
  });

  router.patch("/me", requireActive, async (req, res) => {
    const input = profileUpdateSchema.parse(req.body);
    res.json(await service.updateProfile(req.account, input));
  });

  if (enableRateLimit) {
    router.use("/me/password", createPasswordRateLimiter(windowMs, authLimit));
  }

  router.patch("/me/password", requireActive, async (req, res) => {
    const input = passwordChangeSchema.parse(req.body);
    res.json(await service.changePassword(req.account, input));
  });

  router.patch(
    "/me/availability",
    requireActive,
    requireRole("driver"),
    async (req, res) => {
      const { online } = availabilitySchema.parse(req.body);
      res.json(await service.setAvailability(req.account, online));
    },
  );

  router.patch(
    "/me/location",
    requireActive,
    requireRole("driver"),
    async (req, res) => {
      const point = locationUpdateSchema.parse(req.body);
      res.json(await service.updateLocation(req.account, point));
    },
  );

  router.get(
    "/users/:id/reviews",
    authenticate,
    requireActive,
    async (req, res) => {
      const targetId = objectIdSchema.parse(req.params.id);
      const { page } = reviewsQuerySchema.parse(req.query);
      res.json(await service.listUserReviews(req.account, targetId, page));
    },
  );

  return router;
}
