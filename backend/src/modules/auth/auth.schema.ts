import { z } from "zod";
import {
  emailSchema,
  licenseNumberSchema,
  nidNumberSchema,
  passwordSchema,
  phoneSchema,
  shortTextSchema,
  vehiclePlateSchema,
} from "../../core/validation/common.schema";
import { vehicleTypes } from "../../db/models";

export const registerSchema = z
  .object({
    name: shortTextSchema,
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(["rider", "driver"]),
    phone: phoneSchema.optional(),
    vehicle: shortTextSchema.optional(),
    vehicleType: z.enum(vehicleTypes).optional(),
    vehiclePlate: vehiclePlateSchema.optional(),
    licenseNumber: licenseNumberSchema.optional(),
    nidNumber: nidNumberSchema.optional(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(256),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    token: z.string().trim().min(4).max(128),
    newPassword: passwordSchema,
  })
  .strict();

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
