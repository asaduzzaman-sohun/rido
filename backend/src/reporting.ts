import { Router } from "express";
import { z } from "zod";
import {
  active,
  authenticate,
  escapeSearch,
  HttpError,
  only,
  pageNumber,
  publicUser,
} from "./auth";
import {
  accountStates,
  AuditLog,
  participants,
  Ride,
  User,
  userRoles,
} from "./models";
import { rid } from "./rides";

export function reportingRoutes(notify: (...members: string[]) => void) {
  const router = Router();

  router.get(
    "/earnings",
    authenticate,
    active,
    only("driver"),
    async (req, res) => {
      const series = await Ride.aggregate<{ date: string; amount: number }>([
        { $match: { driver: req.account._id, status: "completed" } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: { $arrayElemAt: ["$history.at", -1] },
                timezone: "Asia/Dhaka",
              },
            },
            amount: { $sum: "$fare" },
          },
        },
        { $project: { _id: 0, date: "$_id", amount: 1 } },
        { $sort: { date: 1 } },
      ]);
      const bd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" });
      const now = Date.now(),
        day = 86400000;
      const sumSince = (since: string) =>
        series
          .filter((row) => row.date >= since)
          .reduce((a, b) => a + b.amount, 0);
      res.json({
        daily: sumSince(bd.format(now)),
        weekly: sumSince(bd.format(now - 6 * day)),
        monthly: sumSince(bd.format(now - 29 * day)),
        total: sumSince(""),
        series,
      });
    },
  );

  router.use("/admin", authenticate, active, only("admin"));

  router.get("/admin/users", async (req, res) => {
    const q = z
      .object({
        q: z.string().max(200).optional(),
        page: pageNumber,
        role: z.enum(userRoles).optional(),
        status: z.enum(accountStates).optional(),
      })
      .parse(req.query);
    const filter: Record<string, unknown> = {};
    if (q.q) {
      const pattern = new RegExp(escapeSearch(q.q), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (q.role) filter.role = q.role;
    if (q.status) filter.status = q.status;
    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * 10)
        .limit(10),
      User.countDocuments(filter),
    ]);
    res.json({
      items: users.map(publicUser),
      page: q.page,
      total,
      pages: Math.ceil(total / 10),
    });
  });

  router.patch("/admin/users/:id", async (req, res) => {
    const body = z
      .object({
        status: z.enum(["active", "suspended", "blocked"]).optional(),
        kycStatus: z.enum(["verified", "rejected"]).optional(),
        kycNotes: z.string().trim().max(300).optional(),
      })
      .strict()
      .refine(
        (v) => v.status !== undefined || v.kycStatus !== undefined,
        "Provide status or kycStatus",
      )
      .parse(req.body);

    const user = await User.findById(rid.parse(req.params.id)).select(
      "+sessionVersion",
    );
    if (!user) throw new HttpError(404, "Account not found");
    if (user.role === "admin")
      throw new HttpError(403, "Status unavailable for this role");

    if (body.kycStatus !== undefined) {
      if (user.role !== "driver")
        throw new HttpError(400, "KYC applies only to driver accounts");
      if (
        body.kycStatus === "verified" &&
        user.kycStatus === "not_submitted"
      ) {
        throw new HttpError(
          400,
          "Driver has not submitted KYC documents yet",
        );
      }
      user.kycStatus = body.kycStatus;
      if (body.kycNotes !== undefined) user.kycNotes = body.kycNotes;
    }

    if (body.status !== undefined) {
      if (body.status === "suspended" && user.role !== "driver")
        throw new HttpError(403, "Status unavailable for this role");
      if (
        body.status === "active" &&
        user.role === "driver" &&
        user.kycStatus === "rejected"
      ) {
        throw new HttpError(
          400,
          "Verify driver KYC before activating a rejected driver",
        );
      }
      if (
        body.status !== "active" &&
        (await Ride.exists({
          riderActive: true,
          $or: [{ driver: user._id }, { rider: user._id }],
        }))
      )
        throw new HttpError(
          409,
          "Finish or force-cancel the active ride before changing account status",
        );
      user.status = body.status;
      if (body.status !== "active") {
        user.online = false;
        user.sessionVersion = (user.sessionVersion ?? 0) + 1;
      }
    }

    await user.save();

    const changes: string[] = [];
    if (body.status) changes.push(`status=${body.status}`);
    if (body.kycStatus) changes.push(`kyc=${body.kycStatus}`);
    if (body.kycNotes) changes.push(`notes="${body.kycNotes}"`);

    await AuditLog.create({
      actor: req.account._id,
      action: body.kycStatus
        ? `driver.kyc_${body.kycStatus}`
        : "user.status_updated",
      targetUser: user._id,
      details: changes.join(", "),
    });

    notify(String(user._id));
    res.json(publicUser(user));
  });

  router.patch("/admin/rides/:id/cancel", async (req, res) => {
    const rideId = rid.parse(req.params.id);
    const { reason } = z
      .object({ reason: z.string().trim().max(200).default("Cancelled by admin") })
      .strict()
      .parse(req.body ?? {});

    const ride = await Ride.findOneAndUpdate(
      { _id: rideId, riderActive: true },
      {
        $set: {
          status: "cancelled",
          riderActive: false,
          driverActive: false,
          cancelledBy: "admin",
          cancelReason: reason,
        },
        $push: { history: { status: "cancelled", at: new Date() } },
      },
      { returnDocument: "after" },
    ).select("-rejectedBy");

    if (!ride) throw new HttpError(409, "No active ride found to cancel");

    await AuditLog.create({
      actor: req.account._id,
      action: "ride.force_cancelled",
      targetUser: ride.rider,
      details: `ride=${ride._id}, reason="${reason}"`,
    });

    notify("drivers", String(ride.rider), String(ride.driver ?? ""));
    res.json(await ride.populate(participants));
  });

  router.get("/admin/audit-logs", async (req, res) => {
    const { page } = z.object({ page: pageNumber }).parse(req.query);
    const [logs, total] = await Promise.all([
      AuditLog.find({})
        .sort({ createdAt: -1 })
        .skip((page - 1) * 15)
        .limit(15)
        .populate({ path: "actor", select: "name email" })
        .populate({ path: "targetUser", select: "name email role" }),
      AuditLog.countDocuments({}),
    ]);
    res.json({
      items: logs.map((l) => ({
        _id: String(l._id),
        action: l.action,
        details: l.details,
        createdAt: l.createdAt,
        actor: l.actor,
        targetUser: l.targetUser,
      })),
      total,
      page,
      pages: Math.ceil(total / 15),
    });
  });

  router.get("/admin/analytics", async (_req, res) => {
    const [
      rideCount,
      completedRides,
      cancelledRides,
      activeDrivers,
      pendingDrivers,
      totalUsers,
      series,
    ] = await Promise.all([
      Ride.countDocuments(),
      Ride.countDocuments({ status: "completed" }),
      Ride.countDocuments({ status: "cancelled" }),
      User.countDocuments({ role: "driver", online: true, status: "active" }),
      User.countDocuments({ role: "driver", status: "pending" }),
      User.countDocuments(),
      Ride.aggregate<{ date: string; rides: number; revenue: number }>([
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Dhaka",
              },
            },
            rides: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$fare", 0] },
            },
          },
        },
        { $project: { _id: 0, date: "$_id", rides: 1, revenue: 1 } },
        { $sort: { date: 1 } },
      ]),
    ]);
    res.json({
      rideCount,
      completedRides,
      cancelledRides,
      activeDrivers,
      pendingDrivers,
      totalUsers,
      revenue: series.reduce((sum, row) => sum + row.revenue, 0),
      series,
    });
  });

  return router;
}
