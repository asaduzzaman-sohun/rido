import bcrypt from "bcryptjs";
import { HttpError } from "../../core/errors/httpError";
import type { RealtimeNotifier } from "../../core/realtime/socket";
import { Ride, User, type Account } from "../../db/models";
import {
  assertCanReadReviews,
  assertProfileUpdateAllowedForRole,
  evaluateKycUpdate,
} from "./users.domain";
import type {
  KycUpdateInput,
  LocationUpdateInput,
  PasswordChangeInput,
  ProfileUpdateInput,
} from "./users.schema";
import { createSessionPayload, serializePublicUser } from "./users.serializer";

export class UsersService {
  constructor(private readonly realtime: RealtimeNotifier) {}

  getMe(account: Account) {
    return serializePublicUser(account);
  }

  async submitDriverKyc(account: Account, input: KycUpdateInput) {
    const { needsReapproval } = evaluateKycUpdate(account.status);
    if (
      needsReapproval &&
      (await Ride.exists({ driver: account._id, driverActive: true }))
    ) {
      throw new HttpError(
        409,
        "Finish your active ride before updating KYC documents",
      );
    }

    const user = await User.findByIdAndUpdate(
      account._id,
      {
        $set: {
          ...input,
          kycStatus: "submitted",
          kycNotes: "",
          ...(needsReapproval ? { status: "pending", online: false } : {}),
        },
      },
      { returnDocument: "after" },
    ).orFail();

    if (needsReapproval) {
      this.realtime.disconnectUser(String(account._id));
      this.realtime.notify(String(account._id));
    }

    return serializePublicUser(user);
  }

  async updateProfile(account: Account, input: ProfileUpdateInput) {
    assertProfileUpdateAllowedForRole(account.role, input);
    const user = await User.findByIdAndUpdate(
      account._id,
      { $set: input },
      { returnDocument: "after" },
    ).orFail();
    return serializePublicUser(user);
  }

  async changePassword(account: Account, input: PasswordChangeInput) {
    const user = await User.findById(account._id)
      .select("+passwordHash +sessionVersion")
      .orFail();
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new HttpError(400, "Current password is incorrect");
    }
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash },
      {
        $set: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    ).select("+sessionVersion");

    if (!updated) {
      throw new HttpError(409, "Password has changed. Sign in again");
    }

    this.realtime.disconnectUser(String(user._id));
    return createSessionPayload(updated);
  }

  async setAvailability(account: Account, online: boolean) {
    const user = await User.findOneAndUpdate(
      { _id: account._id, status: "active" },
      { $set: { online } },
      { returnDocument: "after" },
    );
    if (!user) throw new HttpError(403, "Account unavailable");
    return serializePublicUser(user);
  }

  async updateLocation(account: Account, point: LocationUpdateInput) {
    const user = await User.findOneAndUpdate(
      { _id: account._id, status: "active" },
      {
        $set: {
          location: { type: "Point", coordinates: [point.lng, point.lat] },
          locationUpdatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );
    if (!user) throw new HttpError(403, "Account unavailable");
    return serializePublicUser(user);
  }

  async listUserReviews(viewer: Account, targetId: string, page: number) {
    const target = await User.findById(targetId);
    if (!target) throw new HttpError(404, "Account not found");

    assertCanReadReviews({
      viewerId: String(viewer._id),
      viewerRole: viewer.role,
      targetId: String(target._id),
      targetRole: target.role,
    });

    const isDriver = target.role === "driver";
    const filter: Record<string, unknown> = isDriver
      ? {
          driver: target._id,
          status: "completed",
          "ratings.riderToDriver.score": { $exists: true },
        }
      : {
          rider: target._id,
          status: "completed",
          "ratings.driverToRider.score": { $exists: true },
        };

    const [rides, total] = await Promise.all([
      Ride.find(filter)
        .select("pickup destination ratings createdAt rider driver")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 10)
        .limit(10)
        .populate({
          path: isDriver ? "rider" : "driver",
          select: "name",
        }),
      Ride.countDocuments(filter),
    ]);

    const items = rides.map((r) => {
      const entry = isDriver
        ? r.ratings?.riderToDriver
        : r.ratings?.driverToRider;
      const peer = (isDriver ? r.rider : r.driver) as
        | { name?: string }
        | undefined;
      return {
        _id: String(r._id),
        score: entry?.score ?? 0,
        comment: entry?.comment ?? "",
        at: entry?.at ?? r.createdAt,
        byName: peer?.name ?? "Rido Member",
      };
    });

    return {
      userId: String(target._id),
      name: target.name,
      role: target.role,
      ratingAvg: target.ratingAvg ?? 0,
      ratingCount: target.ratingCount ?? 0,
      items,
      total,
      page,
      pages: Math.ceil(total / 10),
    };
  }
}
