import mongoose, { Schema } from "mongoose";

export const userRoles = ["rider", "driver", "admin"] as const;
export const accountStates = [
  "active",
  "pending",
  "blocked",
  "suspended",
] as const;
export const kycStates = [
  "not_submitted",
  "submitted",
  "verified",
  "rejected",
] as const;
export const rideStates = [
  "requested",
  "accepted",
  "picked_up",
  "in_transit",
  "completed",
  "cancelled",
] as const;
export const vehicleTypes = ["bike", "cng", "car", "premier"] as const;
export type VehicleType = (typeof vehicleTypes)[number];
export const liveStates = rideStates.slice(0, 4);

const geoPointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const ratingEntrySchema = new Schema(
  {
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", maxlength: 500 },
    at: { type: Date, required: true },
  },
  { _id: false },
);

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
    sessionVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);
userSchema.index({ location: "2dsphere" }, { sparse: true });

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
    pickupPoint: { type: geoPointSchema, default: undefined },
    vehicleType: { type: String, enum: vehicleTypes, default: "car" },
    paymentMethod: { type: String, required: true },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid"],
      default: "pending",
    },
    promoCode: { type: String, default: undefined },
    discount: { type: Number, default: 0 },
    fare: { type: Number, required: true },
    pickupOtp: { type: String, default: undefined },
    cancelledBy: {
      type: String,
      enum: ["rider", "driver", "admin"],
      default: undefined,
    },
    cancelReason: { type: String, default: undefined },
    status: { type: String, enum: rideStates, required: true },
    riderActive: { type: Boolean, required: true },
    driverActive: { type: Boolean, required: true },
    history: [new Schema({ status: String, at: Date }, { _id: false })],
    driverLocation: new Schema({ lng: Number, lat: Number }, { _id: false }),
    ratings: new Schema(
      {
        riderToDriver: { type: ratingEntrySchema, default: undefined },
        driverToRider: { type: ratingEntrySchema, default: undefined },
      },
      { _id: false },
    ),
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
rideSchema.index({ pickupPoint: "2dsphere" }, { sparse: true });
rideSchema.index({ status: 1, createdAt: 1 });
rideSchema.index({ driver: 1, status: 1 });
rideSchema.index({ rider: 1, promoCode: 1 });
rideSchema.index({ createdAt: -1 });
export const Ride = mongoose.model("Ride", rideSchema);

export const participants = [
  { path: "rider", select: "name phone ratingAvg ratingCount" },
  { path: "driver", select: "name phone vehicle vehicleType ratingAvg ratingCount" },
];
export const openOfferParticipants = [
  { path: "rider", select: "name ratingAvg ratingCount" },
];

const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    targetUser: { type: Schema.Types.ObjectId, ref: "User", default: null },
    details: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
