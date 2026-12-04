import { z } from "zod";
import {
  licenseNumberSchema,
  nidNumberSchema,
  pageNumberSchema,
  passwordSchema,
  phoneSchema,
  shortTextSchema,
  vehiclePlateSchema,
} from "../../core/validation/common.schema";
import { vehicleTypes } from "../../db/models";

export const kycUpdateSchema = z
  .object({
    vehicle: shortTextSchema,
    vehicleType: z.enum(vehicleTypes).optional(),
    vehiclePlate: vehiclePlateSchema,
    licenseNumber: licenseNumberSchema,
    nidNumber: nidNumberSchema,
  })
  .strict();

export type KycUpdateInput = z.infer<typeof kycUpdateSchema>;

export const profileUpdateSchema = z
  .object({
    name: shortTextSchema.optional(),
    phone: phoneSchema.optional(),
    vehicle: z.string().trim().max(200).optional(),
    vehicleType: z.enum(vehicleTypes).optional(),
    emergencyContact: phoneSchema.optional(),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: passwordSchema,
  })
  .strict();

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

export const availabilitySchema = z
  .object({
    online: z.boolean(),
  })
  .strict();

export const locationUpdateSchema = z
  .object({
    lng: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
  })
  .strict();

export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;

export const reviewsQuerySchema = z.object({
  page: pageNumberSchema,
});
