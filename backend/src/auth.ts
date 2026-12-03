import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { Account, User } from "./models";

declare global {
  namespace Express {
    interface Request {
      account: Account;
    }
  }
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  return value;
}
export function publicUser(user: Account) {
  const {
    _id,
    name,
    email,
    role,
    status,
    online,
    phone,
    vehicle,
    vehicleType,
    vehiclePlate,
    licenseNumber,
    nidNumber,
    kycStatus,
    kycNotes,
    emergencyContact,
    location,
    ratingAvg,
    ratingCount,
  } = user;
  const coords = location?.coordinates;
  return {
    _id,
    name,
    email,
    role,
    status,
    online,
    phone,
    vehicle,
    vehicleType: vehicleType ?? "car",
    vehiclePlate: vehiclePlate ?? "",
    licenseNumber: licenseNumber ?? "",
    nidNumber: nidNumber ?? "",
    kycStatus: kycStatus ?? "not_submitted",
    kycNotes: kycNotes ?? "",
    emergencyContact,
    location:
      coords && coords.length === 2
        ? { lng: coords[0], lat: coords[1] }
        : undefined,
    ratingAvg: ratingAvg ?? 0,
    ratingCount: ratingCount ?? 0,
  };
}
export function session(user: Account) {
  const token = jwt.sign({ v: user.sessionVersion ?? 0 }, secret(), {
    subject: String(user._id),
    expiresIn: "7d",
    algorithm: "HS256",
  });
  return { token, user: publicUser(user) };
}
export async function resolveToken(token: string) {
  let claims;
  try {
    claims = jwt.verify(token, secret(), { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Please sign in again");
  }
  if (typeof claims === "string" || !claims.sub)
    throw new HttpError(401, "Invalid session");
  const user = await User.findById(claims.sub).select("+sessionVersion");
  if (!user || user.sessionVersion !== claims.v)
    throw new HttpError(401, "Please sign in again");
  return user;
}
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  req.account = await resolveToken(
    (req.headers.authorization ?? "").replace(/^Bearer /i, ""),
  );
  next();
}
export function active(req: Request, res: Response, next: NextFunction) {
  if (req.account.status !== "active")
    throw new HttpError(403, "Account is " + req.account.status);
  next();
}
export function only(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(req.account.role))
      throw new HttpError(403, "Permission denied");
    next();
  };
}
export const password = z
  .string()
  .min(8)
  .refine(
    (p) => Buffer.byteLength(p) <= 72,
    "Password must fit 72 UTF-8 bytes",
  );
export const email = z.string().trim().email().max(254).toLowerCase();
export const shortText = z.string().trim().min(1).max(200);
export const pageNumber = z.coerce.number().int().min(1).max(100000).default(1);
export const phone = z
  .string()
  .trim()
  .max(40)
  .refine(
    (v) => v === "" || /^[+]?[\d\s\-()]{7,20}$/.test(v),
    "Enter a valid phone number",
  );
export const nidNumber = z
  .string()
  .trim()
  .regex(/^\d{10,17}$/, "NID must be 10 to 17 digits");
export const licenseNumber = z
  .string()
  .trim()
  .min(5, "License number must be at least 5 characters")
  .max(60);
export const vehiclePlate = z
  .string()
  .trim()
  .min(3, "Vehicle plate must be at least 3 characters")
  .max(40);
export function escapeSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
