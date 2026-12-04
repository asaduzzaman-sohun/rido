import { HttpError } from "../../core/errors/httpError";
import type { RealtimeNotifier } from "../../core/realtime/socket";
import { escapeSearch } from "../../core/validation/common.schema";
import {
  AuditLog,
  participants,
  Ride,
  User,
  type Account,
} from "../../db/models";
import { serializePublicUser } from "../users/users.serializer";
import { evaluateAdminModeration } from "./admin.domain";
import type {
  AdminModerateUserInput,
  AdminUsersQuery,
} from "./admin.schema";

export class AdminService {
  constructor(private readonly realtime: RealtimeNotifier) {}

  async listUsers(q: AdminUsersQuery) {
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

    return {
      items: users.map((u) =>
        serializePublicUser(u, { maskSensitivePii: true }),
      ),
      page: q.page,
      total,
      pages: Math.ceil(total / 10),
    };
  }

  async moderateUser(
    actor: Account,
    targetUserId: string,
    input: AdminModerateUserInput,
  ) {
    const user = await User.findById(targetUserId).select("+sessionVersion");
    if (!user) throw new HttpError(404, "Account not found");

    const decision = evaluateAdminModeration({
      targetRole: user.role,
      currentKycStatus: user.kycStatus ?? "not_submitted",
      input,
    });

    if (
      decision.shouldRevokeSessions &&
      (await Ride.exists({
        riderActive: true,
        $or: [{ driver: user._id }, { rider: user._id }],
      }))
    ) {
      throw new HttpError(
        409,
        "Finish or force-cancel the active ride before changing account status",
      );
    }

    if (decision.nextKycStatus !== undefined) {
      user.kycStatus = decision.nextKycStatus;
      if (decision.nextKycNotes !== undefined) {
        user.kycNotes = decision.nextKycNotes;
      }
    }

    if (decision.nextStatus !== undefined) {
      user.status = decision.nextStatus;
      if (decision.shouldRevokeSessions) {
        user.online = false;
        user.sessionVersion = (user.sessionVersion ?? 0) + 1;
      }
    }

    await user.save();

    await AuditLog.create({
      actor: actor._id,
      action: decision.auditAction,
      targetUser: user._id,
      details: decision.auditDetails,
    });

    if (decision.shouldRevokeSessions) {
      this.realtime.disconnectUser(String(user._id));
    }
    this.realtime.notify(String(user._id));

    return serializePublicUser(user);
  }

  async forceCancelRide(actor: Account, rideId: string, reason: string) {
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
      actor: actor._id,
      action: "ride.force_cancelled",
      targetUser: ride.rider,
      details: `ride=${ride._id}, reason="${reason}"`,
    });

    this.realtime.notify(
      "drivers",
      String(ride.rider),
      String(ride.driver ?? ""),
    );
    return ride.populate(participants);
  }

  async listAuditLogs(page: number) {
    const [logs, total] = await Promise.all([
      AuditLog.find({})
        .sort({ createdAt: -1 })
        .skip((page - 1) * 15)
        .limit(15)
        .populate({ path: "actor", select: "name email" })
        .populate({ path: "targetUser", select: "name email role" }),
      AuditLog.countDocuments({}),
    ]);

    return {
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
    };
  }

  async getPlatformAnalytics() {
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

    return {
      rideCount,
      completedRides,
      cancelledRides,
      activeDrivers,
      pendingDrivers,
      totalUsers,
      revenue: series.reduce((sum, row) => sum + row.revenue, 0),
      series,
    };
  }
}
