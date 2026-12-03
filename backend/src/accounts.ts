import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { User } from "./models";
import {
  HttpError,
  active,
  authenticate,
  email,
  only,
  password,
  phone,
  publicUser,
  session,
  shortText,
} from "./auth";

export const accounts = Router();
accounts.use(
  "/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts. Try again later." },
  }),
);
accounts.post("/auth/register", async (req, res) => {
  const data = z
    .object({
      name: shortText,
      email,
      password,
      role: z.enum(["rider", "driver"]),
      phone: phone.optional(),
      vehicle: shortText.optional(),
    })
    .parse(req.body);
  const { password: plain, ...details } = data;
  const user = await User.create({
    ...details,
    passwordHash: await bcrypt.hash(plain, 12),
    status: data.role === "driver" ? "pending" : "active",
  });
  res.status(201).json(session(user));
});
accounts.post("/auth/login", async (req, res) => {
  const data = z
    .object({ email, password: z.string().min(1).max(256) })
    .parse(req.body);
  const user = await User.findOne({ email: data.email }).select(
    "+passwordHash +sessionVersion",
  );
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash)))
    throw new HttpError(401, "Invalid email or password");
  res.json(session(user));
});
accounts.use("/me", authenticate);
accounts.get("/me", (req, res) => {
  res.json(publicUser(req.account));
});
accounts.patch("/me", active, async (req, res) => {
  const data = z
    .object({
      name: shortText.optional(),
      phone: phone.optional(),
      vehicle: z.string().trim().max(200).optional(),
      emergencyContact: phone.optional(),
    })
    .strict()
    .parse(req.body);
  if (data.vehicle !== undefined && req.account.role !== "driver")
    throw new HttpError(400, "Only drivers have vehicle details");
  const user = await User.findByIdAndUpdate(
    req.account._id,
    { $set: data },
    { new: true },
  ).orFail();
  res.json(publicUser(user));
});
accounts.patch("/me/password", active, async (req, res) => {
  const data = z
    .object({
      currentPassword: z.string().min(1).max(256),
      newPassword: password,
    })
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
    { new: true },
  ).select("+sessionVersion");
  if (!updated) throw new HttpError(409, "Password has changed. Sign in again");
  res.json(session(updated));
});
accounts.patch("/me/availability", active, only("driver"), async (req, res) => {
  const { online } = z.object({ online: z.boolean() }).parse(req.body);
  const user = await User.findOneAndUpdate(
    { _id: req.account._id, status: "active" },
    { $set: { online } },
    { new: true },
  );
  if (!user) throw new HttpError(403, "Account unavailable");
  res.json(publicUser(user));
});
