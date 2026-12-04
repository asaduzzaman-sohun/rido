import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, "Invalid record ID");

export const passwordSchema = z
  .string()
  .min(8)
  .refine(
    (p) => Buffer.byteLength(p) <= 72,
    "Password must fit 72 UTF-8 bytes",
  );

export const emailSchema = z.string().trim().email().max(254).toLowerCase();

export const shortTextSchema = z.string().trim().min(1).max(200);

export const pageNumberSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(100000)
  .default(1);

export const phoneSchema = z
  .string()
  .trim()
  .max(40)
  .refine(
    (v) => v === "" || /^[+]?[\d\s\-()]{7,20}$/.test(v),
    "Enter a valid phone number",
  );

export const nidNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{10,17}$/, "NID must be 10 to 17 digits");

export const licenseNumberSchema = z
  .string()
  .trim()
  .min(5, "License number must be at least 5 characters")
  .max(60);

export const vehiclePlateSchema = z
  .string()
  .trim()
  .min(3, "Vehicle plate must be at least 3 characters")
  .max(40);

export const isoDateSchema = z
  .string()
  .refine((v) => Number.isFinite(Date.parse(v)), "Invalid date");

export const coordinatesTupleSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export function escapeSearch(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
