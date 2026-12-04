import { HttpError } from "../../core/errors/httpError";
import type { AccountStatus, UserRole } from "../../db/models";
import type { ProfileUpdateInput } from "./users.schema";

export function evaluateKycUpdate(currentStatus: AccountStatus): {
  needsReapproval: boolean;
} {
  if (currentStatus === "blocked") {
    throw new HttpError(403, "Account is blocked");
  }
  return {
    needsReapproval: currentStatus === "active",
  };
}

export function assertProfileUpdateAllowedForRole(
  role: UserRole,
  input: ProfileUpdateInput,
): void {
  if (
    (input.vehicle !== undefined || input.vehicleType !== undefined) &&
    role !== "driver"
  ) {
    throw new HttpError(400, "Only drivers have vehicle details");
  }
}

export function assertCanReadReviews(params: {
  viewerId: string;
  viewerRole: UserRole;
  targetId: string;
  targetRole: UserRole;
}): void {
  if (
    params.targetRole !== "driver" &&
    params.viewerRole !== "admin" &&
    params.viewerId !== params.targetId
  ) {
    throw new HttpError(403, "Rider reviews are private");
  }
}
