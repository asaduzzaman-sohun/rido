import mongoose, { Schema } from "mongoose";
import { geoPointSchema, rideStates, vehicleTypes } from "./shared";

const ratingEntrySchema = new Schema(
  {
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", maxlength: 500 },
    at: { type: Date, required: true },
  },
  { _id: false },
);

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
    otpAttempts: { type: Number, default: 0, select: false },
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
  {
    path: "driver",
    select: "name phone vehicle vehicleType ratingAvg ratingCount",
  },
];

export const openOfferParticipants = [
  { path: "rider", select: "name ratingAvg ratingCount" },
];
