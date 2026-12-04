import { Schema } from "mongoose";

export const userRoles = ["rider", "driver", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

export const accountStates = [
  "active",
  "pending",
  "blocked",
  "suspended",
] as const;
export type AccountStatus = (typeof accountStates)[number];

export const kycStates = [
  "not_submitted",
  "submitted",
  "verified",
  "rejected",
] as const;
export type KycStatus = (typeof kycStates)[number];

export const rideStates = [
  "requested",
  "accepted",
  "picked_up",
  "in_transit",
  "completed",
  "cancelled",
] as const;
export type RideStatus = (typeof rideStates)[number];

export const vehicleTypes = ["bike", "cng", "car", "premier"] as const;
export type VehicleType = (typeof vehicleTypes)[number];

export const liveStates = rideStates.slice(0, 4);

export const geoPointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);
