import { z } from "zod";
import {
  coordinatesTupleSchema,
  isoDateSchema,
  objectIdSchema,
  pageNumberSchema,
  shortTextSchema,
} from "../../core/validation/common.schema";
import { rideStates, vehicleTypes } from "../../db/models";

export const tripRequestSchema = z
  .object({
    pickup: shortTextSchema,
    destination: shortTextSchema,
    pickupCoords: coordinatesTupleSchema.optional(),
    destinationCoords: coordinatesTupleSchema.optional(),
    vehicleType: z.enum(vehicleTypes).default("car"),
    promoCode: z.string().trim().max(32).optional(),
    paymentMethod: z.enum(["cash", "wallet", "card"]).default("cash"),
  })
  .refine(
    (x) => x.pickup.toLowerCase() !== x.destination.toLowerCase(),
    "Choose a different destination",
  )
  .refine(
    (x) => Boolean(x.pickupCoords) === Boolean(x.destinationCoords),
    "Provide both coordinate pairs",
  );

export type TripRequestInput = z.infer<typeof tripRequestSchema>;

export const nearbyDriversQuerySchema = z.object({
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  radiusKm: z.coerce.number().min(0.5).max(50).default(10),
  vehicleType: z.enum(vehicleTypes).optional(),
});

export type NearbyDriversQuery = z.infer<typeof nearbyDriversQuerySchema>;

export const incomingOffersQuerySchema = z.object({
  radiusKm: z.coerce.number().min(0.5).max(50).default(10),
});

export const rideListQuerySchema = z.object({
  page: pageNumberSchema,
  status: z.enum(rideStates).optional(),
  search: z.string().max(200).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  minFare: z.coerce.number().nonnegative().optional(),
  maxFare: z.coerce.number().nonnegative().optional(),
  driver: objectIdSchema.optional(),
  rider: objectIdSchema.optional(),
});

export type RideListQuery = z.infer<typeof rideListQuerySchema>;

export const driverRideLocationSchema = z
  .object({
    lng: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
  })
  .strict();

export type DriverRideLocationInput = z.infer<typeof driverRideLocationSchema>;

export const rideRatingSchema = z
  .object({
    score: z.number().int().min(1).max(5),
    comment: z.string().trim().max(500).default(""),
  })
  .strict();

export type RideRatingInput = z.infer<typeof rideRatingSchema>;

export const rideStatusUpdateSchema = z
  .object({
    status: z.enum([
      "accepted",
      "picked_up",
      "in_transit",
      "completed",
      "cancelled",
      "rejected",
    ]),
    otp: z
      .string()
      .trim()
      .regex(/^\d{4}$/, "OTP must be 4 digits")
      .optional(),
    reason: z.string().trim().max(200).optional(),
  })
  .strict();

export type RideStatusUpdateInput = z.infer<typeof rideStatusUpdateSchema>;
