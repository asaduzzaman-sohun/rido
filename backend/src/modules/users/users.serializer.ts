import { signSessionToken } from "../../core/middleware/auth.middleware";
import type { Account } from "../../db/models";

export function maskNidNumber(nid?: string): string {
  if (!nid) return "";
  const trimmed = nid.trim();
  if (trimmed.length <= 4) return trimmed;
  return "*".repeat(trimmed.length - 4) + trimmed.slice(-4);
}

export function serializePublicUser(
  user: Account,
  options: { maskSensitivePii?: boolean } = {},
) {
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
    nidNumber: options.maskSensitivePii
      ? maskNidNumber(nidNumber)
      : (nidNumber ?? ""),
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

export function createSessionPayload(user: Account) {
  return {
    token: signSessionToken(user),
    user: serializePublicUser(user),
  };
}
