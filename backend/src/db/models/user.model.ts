import mongoose, { Schema } from "mongoose";
import {
  accountStates,
  geoPointSchema,
  kycStates,
  userRoles,
  vehicleTypes,
} from "./shared";

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: userRoles, required: true },
    status: { type: String, enum: accountStates, required: true },
    online: { type: Boolean, default: false },
    phone: { type: String, default: "" },
    vehicle: { type: String, default: "" },
    vehicleType: { type: String, enum: vehicleTypes, default: "car" },
    vehiclePlate: { type: String, default: "" },
    licenseNumber: { type: String, default: "" },
    nidNumber: { type: String, default: "" },
    kycStatus: { type: String, enum: kycStates, default: "not_submitted" },
    kycNotes: { type: String, default: "" },
    emergencyContact: { type: String, default: "" },
    location: { type: geoPointSchema, default: undefined },
    locationUpdatedAt: { type: Date, default: undefined },
    ratingSum: { type: Number, default: 0, select: false },
    ratingCount: { type: Number, default: 0 },
    ratingAvg: { type: Number, default: 0 },
    resetTokenHash: { type: String, default: undefined, select: false },
    resetTokenExpiresAt: { type: Date, default: undefined, select: false },
    resetTokenAttempts: { type: Number, default: 0, select: false },
    sessionVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

userSchema.index({ location: "2dsphere" }, { sparse: true });

export const User = mongoose.model("User", userSchema);
export type Account = InstanceType<typeof User>;
