import type { UserRole } from "../../db/models";

function stripPhone(participant: unknown): unknown {
  if (!participant || typeof participant !== "object") return participant;
  if ("phone" in (participant as Record<string, unknown>)) {
    const copy = { ...(participant as Record<string, unknown>) };
    delete copy.phone;
    return copy;
  }
  return participant;
}

export function serializeRideForRole(ride: unknown, role: UserRole) {
  if (!ride) return ride;
  const obj =
    typeof (ride as { toObject?: () => Record<string, unknown> }).toObject ===
    "function"
      ? (ride as { toObject: () => Record<string, unknown> }).toObject()
      : { ...(ride as Record<string, unknown>) };

  if (role === "driver") {
    delete obj.pickupOtp;
  }

  // Strip raw personal phone numbers once a trip is finished or cancelled
  if (
    role !== "admin" &&
    (obj.status === "completed" || obj.status === "cancelled")
  ) {
    if (obj.rider) obj.rider = stripPhone(obj.rider);
    if (obj.driver) obj.driver = stripPhone(obj.driver);
  }

  return obj;
}
