import crypto from "node:crypto";
import type {
  AccountStatus,
  KycStatus,
  VehicleType,
} from "../../db/models";
import type { RegisterInput } from "./auth.schema";

export const RESET_TOKEN_TTL_MINUTES = 15;
export const MAX_RESET_TOKEN_ATTEMPTS = 5;

export function deriveInitialRegistrationState(
  input: Pick<
    RegisterInput,
    "role" | "vehicleType" | "licenseNumber" | "nidNumber" | "vehiclePlate"
  >,
): {
  status: AccountStatus;
  kycStatus: KycStatus;
  vehicleType: VehicleType;
} {
  const hasKyc =
    input.role === "driver" &&
    Boolean(input.licenseNumber || input.nidNumber || input.vehiclePlate);

  return {
    status: input.role === "driver" ? "pending" : "active",
    kycStatus: hasKyc ? "submitted" : "not_submitted",
    vehicleType: input.vehicleType ?? "car",
  };
}

export function hashResetToken(rawToken: string): string {
  return crypto
    .createHash("sha256")
    .update(rawToken.trim().toUpperCase())
    .digest("hex");
}

export function generateResetToken(nowMs = Date.now()): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(8).toString("hex").toUpperCase();
  return {
    rawToken,
    tokenHash: hashResetToken(rawToken),
    expiresAt: new Date(nowMs + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
  };
}

export function verifyResetTokenConstantTime(
  candidateRawToken: string,
  expectedHashHex: string,
): boolean {
  const candidateBuf = Buffer.from(hashResetToken(candidateRawToken), "hex");
  const expectedBuf = Buffer.from(expectedHashHex, "hex");
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

export function shouldExposeDevResetToken(env: {
  NODE_ENV?: string;
  ALLOW_DEV_RESET_TOKEN?: string;
}): boolean {
  if (env.NODE_ENV === "production") return false;
  return env.NODE_ENV === "test" || env.ALLOW_DEV_RESET_TOKEN === "true";
}
