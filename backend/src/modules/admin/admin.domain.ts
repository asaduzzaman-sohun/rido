import { HttpError } from "../../core/errors/httpError";
import type {
  AccountStatus,
  KycStatus,
  UserRole,
} from "../../db/models";
import type { AdminModerateUserInput } from "./admin.schema";

export interface ModerationDecision {
  nextStatus?: AccountStatus;
  nextKycStatus?: KycStatus;
  nextKycNotes?: string;
  shouldRevokeSessions: boolean;
  auditAction: string;
  auditDetails: string;
}

export function evaluateAdminModeration(params: {
  targetRole: UserRole;
  currentKycStatus: KycStatus;
  input: AdminModerateUserInput;
}): ModerationDecision {
  const { targetRole, currentKycStatus, input } = params;

  if (targetRole === "admin") {
    throw new HttpError(403, "Status unavailable for this role");
  }

  let effectiveKyc = currentKycStatus;
  if (input.kycStatus !== undefined) {
    if (targetRole !== "driver") {
      throw new HttpError(400, "KYC applies only to driver accounts");
    }
    if (input.kycStatus === "verified" && currentKycStatus === "not_submitted") {
      throw new HttpError(
        400,
        "Driver has not submitted KYC documents yet",
      );
    }
    effectiveKyc = input.kycStatus;
  }

  if (input.status !== undefined) {
    if (input.status === "suspended" && targetRole !== "driver") {
      throw new HttpError(403, "Status unavailable for this role");
    }
    if (
      input.status === "active" &&
      targetRole === "driver" &&
      effectiveKyc === "rejected"
    ) {
      throw new HttpError(
        400,
        "Verify driver KYC before activating a rejected driver",
      );
    }
  }

  const changes: string[] = [];
  if (input.status) changes.push(`status=${input.status}`);
  if (input.kycStatus) changes.push(`kyc=${input.kycStatus}`);
  if (input.kycNotes) changes.push(`notes="${input.kycNotes}"`);

  return {
    nextStatus: input.status,
    nextKycStatus: input.kycStatus,
    nextKycNotes:
      input.kycStatus !== undefined ? input.kycNotes : undefined,
    shouldRevokeSessions:
      input.status !== undefined && input.status !== "active",
    auditAction: input.kycStatus
      ? `driver.kyc_${input.kycStatus}`
      : "user.status_updated",
    auditDetails: changes.join(", "),
  };
}
