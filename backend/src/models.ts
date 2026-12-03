import mongoose, { Schema } from "mongoose";

export const userRoles = ["rider", "driver", "admin"] as const;
export const accountStates = [
  "active",
  "pending",
  "blocked",
  "suspended",
] as const;
export const rideStates = [
  "requested",
  "accepted",
  "picked_up",
  "in_transit",
  "completed",
  "cancelled",
] as const;
export const liveStates = rideStates.slice(0, 4);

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
    emergencyContact: { type: String, default: "" },
    sessionVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);
export const User = mongoose.model("User", userSchema);
export type Account = InstanceType<typeof User>;
const rideSchema = new Schema(
  {
    rider: { type: Schema.Types.ObjectId, ref: "User", required: true },
    driver: { type: Schema.Types.ObjectId, ref: "User", default: null },
    rejectedBy: [{ type: Schema.Types.ObjectId, ref: "User", select: false }],
    pickup: { type: String, required: true },
    destination: { type: String, required: true },
    pickupCoords: { type: [Number], default: undefined },
    destinationCoords: { type: [Number], default: undefined },
    paymentMethod: { type: String, required: true },
    fare: { type: Number, required: true },
    status: { type: String, enum: rideStates, required: true },
    riderActive: { type: Boolean, required: true },
    driverActive: { type: Boolean, required: true },
    history: [new Schema({ status: String, at: Date }, { _id: false })],
    driverLocation: new Schema({ lng: Number, lat: Number }, { _id: false }),
  },
  { timestamps: true },
);
rideSchema.index(
  { rider: 1 },
  { unique: true, partialFilterExpression: { riderActive: true } },
);
rideSchema.index(
  { driver: 1 },
  { unique: true, partialFilterExpression: { driverActive: true } },
);
rideSchema.index({ createdAt: -1 });
export const Ride = mongoose.model("Ride", rideSchema);

export const participants = [
  { path: "rider", select: "name phone" },
  { path: "driver", select: "name phone vehicle" },
];
