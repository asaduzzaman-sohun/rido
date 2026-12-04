import { z } from "zod";
import { pageNumberSchema } from "../../core/validation/common.schema";
import { accountStates, userRoles } from "../../db/models";

export const adminUsersQuerySchema = z.object({
  q: z.string().max(200).optional(),
  page: pageNumberSchema,
  role: z.enum(userRoles).optional(),
  status: z.enum(accountStates).optional(),
});

export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminModerateUserSchema = z
  .object({
    status: z.enum(["active", "suspended", "blocked"]).optional(),
    kycStatus: z.enum(["verified", "rejected"]).optional(),
    kycNotes: z.string().trim().max(300).optional(),
  })
  .strict()
  .refine(
    (v) => v.status !== undefined || v.kycStatus !== undefined,
    "Provide status or kycStatus",
  );

export type AdminModerateUserInput = z.infer<typeof adminModerateUserSchema>;

export const adminForceCancelSchema = z
  .object({
    reason: z.string().trim().max(200).default("Cancelled by admin"),
  })
  .strict();

export const adminAuditLogsQuerySchema = z.object({
  page: pageNumberSchema,
});
