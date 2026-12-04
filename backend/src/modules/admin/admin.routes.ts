import { Router } from "express";
import {
  authenticate,
  requireActive,
  requireRole,
} from "../../core/middleware/auth.middleware";
import { noopRealtime, type RealtimeNotifier } from "../../core/realtime/socket";
import { objectIdSchema } from "../../core/validation/common.schema";
import {
  adminAuditLogsQuerySchema,
  adminForceCancelSchema,
  adminModerateUserSchema,
  adminUsersQuerySchema,
} from "./admin.schema";
import { AdminService } from "./admin.service";

export function createAdminRoutes(realtime: RealtimeNotifier = noopRealtime) {
  const router = Router();
  const admin = Router();
  const service = new AdminService(realtime);

  admin.use(authenticate, requireActive, requireRole("admin"));

  admin.get("/users", async (req, res) => {
    const q = adminUsersQuerySchema.parse(req.query);
    res.json(await service.listUsers(q));
  });

  admin.patch("/users/:id", async (req, res) => {
    const targetUserId = objectIdSchema.parse(req.params.id);
    const input = adminModerateUserSchema.parse(req.body);
    res.json(await service.moderateUser(req.account, targetUserId, input));
  });

  admin.patch("/rides/:id/cancel", async (req, res) => {
    const rideId = objectIdSchema.parse(req.params.id);
    const { reason } = adminForceCancelSchema.parse(req.body ?? {});
    res.json(await service.forceCancelRide(req.account, rideId, reason));
  });

  admin.get("/audit-logs", async (req, res) => {
    const { page } = adminAuditLogsQuerySchema.parse(req.query);
    res.json(await service.listAuditLogs(page));
  });

  admin.get("/analytics", async (_req, res) => {
    res.json(await service.getPlatformAnalytics());
  });

  router.use("/admin", admin);
  return router;
}
