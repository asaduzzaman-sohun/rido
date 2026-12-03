import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { sendPasswordResetEmail } from "./mailer";
import { Ride, User, vehicleTypes } from "./models";
import {
  HttpError,
  active,
  authenticate,
  email,
  licenseNumber,
  nidNumber,
  only,
  pageNumber,
  password,
  phone,
  publicUser,
  session,
  shortText,
  vehiclePlate,
} from "./auth";

export interface AccountsRouterOptions {
  enableRateLimit?: boolean;
  rateLimitWindowMs?: number;
  authRateLimitMax?: number;
}

export function createAccountsRouter(options: AccountsRouterOptions = {}) {
  const accounts = Router();
  const enableRateLimit =
    options.enableRateLimit ?? process.env.NODE_ENV !== "test";
  const windowMs = options.rateLimitWindowMs ?? 15 * 60 * 1000;
  const authLimit = options.authRateLimitMax ?? 20;

  if (enableRateLimit) {
    accounts.use(
      "/auth",
      rateLimit({
        windowMs,
        limit: authLimit,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          code: "RATE_LIMITED",
          message: "Too many attempts. Try again later.",
        },
      }),
    );
  }

  accounts.post("/auth/register", async (req, res) => {
    const data = z
      .object({
        name: shortText,
        email,
        password,
        role: z.enum(["rider", "driver"]),
        phone: phone.optional(),
        vehicle: shortText.optional(),
        vehicleType: z.enum(vehicleTypes).optional(),
        vehiclePlate: vehiclePlate.optional(),
        licenseNumber: licenseNumber.optional(),
        nidNumber: nidNumber.optional(),
      })
      .strict()
      .parse(req.body);
    const { password: plain, ...details } = data;
    const hasKyc =
      data.role === "driver" &&
      Boolean(data.licenseNumber || data.nidNumber || data.vehiclePlate);
    const user = await User.create({
      ...details,
      vehicleType: data.vehicleType ?? "car",
      passwordHash: await bcrypt.hash(plain, 12),
      status: data.role === "driver" ? "pending" : "active",
      kycStatus: hasKyc ? "submitted" : "not_submitted",
    });
    res.status(201).json(session(user));
  });

  accounts.post("/auth/login", async (req, res) => {
    const data = z
      .object({ email, password: z.string().min(1).max(256) })
      .strict()
      .parse(req.body);
    const user = await User.findOne({ email: data.email }).select(
      "+passwordHash +sessionVersion",
    );
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash)))
      throw new HttpError(401, "Invalid email or password");
    if (user.status === "blocked")
      throw new HttpError(403, "Account is blocked");
    res.json(session(user));
  });

  accounts.post("/auth/forgot-password", async (req, res) => {
    const { email: targetEmail } = z.object({ email }).strict().parse(req.body);
    const user = await User.findOne({ email: targetEmail });
    let devResetToken: string | undefined;
    if (user && user.status !== "blocked") {
      const rawToken = crypto.randomBytes(4).toString("hex").toUpperCase();
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetTokenHash: tokenHash,
            resetTokenExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          },
        },
      );
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        token: rawToken,
        expiresMinutes: 15,
      });
      if (
        process.env.NODE_ENV === "test" ||
        process.env.ALLOW_DEV_RESET_TOKEN === "true"
      ) {
        devResetToken = rawToken;
      }
    }
    res.json({
      message:
        "If an account exists for that email, a password reset code has been generated.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  });

  accounts.post("/auth/reset-password", async (req, res) => {
    const data = z
      .object({
        email,
        token: z.string().trim().min(4).max(128),
        newPassword: password,
      })
      .strict()
      .parse(req.body);

    const tokenHash = crypto
      .createHash("sha256")
      .update(data.token.trim().toUpperCase())
      .digest("hex");

    const user = await User.findOne({
      email: data.email,
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select("+sessionVersion");

    if (!user || user.status === "blocked") {
      throw new HttpError(400, "Reset code is invalid or expired");
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash: await bcrypt.hash(data.newPassword, 12) },
        $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 },
        $inc: { sessionVersion: 1 },
      },
    );

    res.json({ message: "Password updated. You can now log in." });
  });

  accounts.use("/me", authenticate);
  accounts.get("/me", (req, res) => {
    res.json(publicUser(req.account));
  });

  accounts.patch("/me/kyc", only("driver"), async (req, res) => {
    if (req.account.status === "blocked") {
      throw new HttpError(403, "Account is blocked");
    }
    const data = z
      .object({
        vehicle: shortText,
        vehicleType: z.enum(vehicleTypes).optional(),
        vehiclePlate,
        licenseNumber,
        nidNumber,
      })
      .strict()
      .parse(req.body);

    const needsReapproval = req.account.status === "active";
    if (
      needsReapproval &&
      (await Ride.exists({ driver: req.account._id, driverActive: true }))
    ) {
      throw new HttpError(
        409,
        "Finish your active ride before updating KYC documents",
      );
    }

    const user = await User.findByIdAndUpdate(
      req.account._id,
      {
        $set: {
          ...data,
          kycStatus: "submitted",
          kycNotes: "",
          ...(needsReapproval ? { status: "pending", online: false } : {}),
        },
      },
      { returnDocument: "after" },
    ).orFail();
    res.json(publicUser(user));
  });

  accounts.patch("/me", active, async (req, res) => {
    const data = z
      .object({
        name: shortText.optional(),
        phone: phone.optional(),
        vehicle: z.string().trim().max(200).optional(),
        vehicleType: z.enum(vehicleTypes).optional(),
        emergencyContact: phone.optional(),
      })
      .strict()
      .parse(req.body);
    if (
      (data.vehicle !== undefined || data.vehicleType !== undefined) &&
      req.account.role !== "driver"
    )
      throw new HttpError(400, "Only drivers have vehicle details");
    const user = await User.findByIdAndUpdate(
      req.account._id,
      { $set: data },
      { returnDocument: "after" },
    ).orFail();
    res.json(publicUser(user));
  });

  if (enableRateLimit) {
    accounts.use(
      "/me/password",
      rateLimit({
        windowMs,
        limit: Math.max(5, Math.floor(authLimit / 2)),
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          code: "RATE_LIMITED",
          message: "Too many password change attempts. Try again later.",
        },
      }),
    );
  }

  accounts.patch("/me/password", active, async (req, res) => {
    const data = z
      .object({
        currentPassword: z.string().min(1).max(256),
        newPassword: password,
      })
      .strict()
      .parse(req.body);
    const user = await User.findById(req.account._id)
      .select("+passwordHash +sessionVersion")
      .orFail();
    if (!(await bcrypt.compare(data.currentPassword, user.passwordHash)))
      throw new HttpError(400, "Current password is incorrect");
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash },
      {
        $set: { passwordHash: await bcrypt.hash(data.newPassword, 12) },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    ).select("+sessionVersion");
    if (!updated) throw new HttpError(409, "Password has changed. Sign in again");
    res.json(session(updated));
  });

  accounts.patch("/me/availability", active, only("driver"), async (req, res) => {
    const { online } = z.object({ online: z.boolean() }).strict().parse(req.body);
    const user = await User.findOneAndUpdate(
      { _id: req.account._id, status: "active" },
      { $set: { online } },
      { returnDocument: "after" },
    );
    if (!user) throw new HttpError(403, "Account unavailable");
    res.json(publicUser(user));
  });

  accounts.patch("/me/location", active, only("driver"), async (req, res) => {
    const { lng, lat } = z
      .object({
        lng: z.number().min(-180).max(180),
        lat: z.number().min(-90).max(90),
      })
      .strict()
      .parse(req.body);
    const user = await User.findOneAndUpdate(
      { _id: req.account._id, status: "active" },
      {
        $set: {
          location: { type: "Point", coordinates: [lng, lat] },
          locationUpdatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );
    if (!user) throw new HttpError(403, "Account unavailable");
    res.json(publicUser(user));
  });

  accounts.get("/users/:id/reviews", authenticate, active, async (req, res) => {
    const targetId = z
      .string()
      .regex(/^[0-9a-f]{24}$/i, "Invalid record ID")
      .parse(req.params.id);
    const { page } = z.object({ page: pageNumber }).parse(req.query);
    const target = await User.findById(targetId);
    if (!target) throw new HttpError(404, "Account not found");

    if (
      target.role !== "driver" &&
      req.account.role !== "admin" &&
      String(req.account._id) !== String(target._id)
    ) {
      throw new HttpError(403, "Rider reviews are private");
    }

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
        .select("_id rider driver ratings pickup destination createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 10)
        .limit(10)
        .populate(
          isDriver
            ? { path: "rider", select: "name" }
            : { path: "driver", select: "name" },
        ),
      Ride.countDocuments(filter),
    ]);

    const items = rides.map((ride) => {
      const entry = isDriver
        ? ride.ratings?.riderToDriver
        : ride.ratings?.driverToRider;
      const author = isDriver
        ? (ride.rider as unknown as { name?: string } | null)
        : (ride.driver as unknown as { name?: string } | null);
      return {
        rideId: String(ride.id),
        score: entry?.score ?? 0,
        comment: entry?.comment ?? "",
        at: entry?.at ?? ride.createdAt,
        byName: author?.name ?? "Rido user",
      };
    });

    res.json({
      ratingAvg: target.ratingAvg ?? 0,
      ratingCount: target.ratingCount ?? 0,
      items,
      total,
      page,
      pages: Math.ceil(total / 10),
    });
  });

  return accounts;
}

export const accounts = createAccountsRouter();
