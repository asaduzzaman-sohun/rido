import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { AuditLog, Ride, User } from "../db/models";

async function seedDemo() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_DEMO_SEED_IN_PROD !== "true"
  ) {
    throw new Error(
      "Refusing to seed public demo credentials when NODE_ENV=production.",
    );
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI before running seed:demo");
  await mongoose.connect(uri);
  await Promise.all([User.init(), Ride.init()]);

  const hash = await bcrypt.hash("DemoPass123!", 10);

  const upsertUser = async (email: string, doc: Record<string, unknown>) =>
    User.findOneAndUpdate(
      { email },
      { $setOnInsert: { email, passwordHash: hash, ...doc } },
      { upsert: true, returnDocument: "after" },
    );

  const admin = await upsertUser("admin@rido.demo", {
    name: "Rido Admin",
    role: "admin",
    status: "active",
    phone: "+8801700000001",
  });

  const rider = await upsertUser("rider@rido.demo", {
    name: "Nusrat Jahan",
    role: "rider",
    status: "active",
    phone: "+8801711112222",
    emergencyContact: "+8801799998888",
    ratingSum: 5,
    ratingCount: 1,
    ratingAvg: 5,
  });

  const driver1 = await upsertUser("driver1@rido.demo", {
    name: "Kamrul Hasan",
    role: "driver",
    status: "active",
    online: true,
    phone: "+8801812345678",
    vehicle: "Toyota Axio (Silver)",
    vehiclePlate: "DHAKA METRO-GA 32-8841",
    licenseNumber: "DL-DHK-904512",
    nidNumber: "1992261098412",
    kycStatus: "verified",
    location: { type: "Point", coordinates: [90.3821, 23.7565] },
    locationUpdatedAt: new Date(),
    ratingSum: 10,
    ratingCount: 2,
    ratingAvg: 5,
  });

  const driver2 = await upsertUser("driver2@rido.demo", {
    name: "Mahmudul Karim",
    role: "driver",
    status: "active",
    online: true,
    phone: "+8801912345678",
    vehicle: "Honda Grace (Pearl White)",
    vehiclePlate: "DHAKA METRO-GA 45-1902",
    licenseNumber: "DL-DHK-882103",
    nidNumber: "1990261144521",
    kycStatus: "verified",
    location: { type: "Point", coordinates: [90.4148, 23.7815] },
    locationUpdatedAt: new Date(),
    ratingSum: 4,
    ratingCount: 1,
    ratingAvg: 4,
  });

  await upsertUser("pending.driver@rido.demo", {
    name: "Sajid Hossain",
    role: "driver",
    status: "pending",
    online: false,
    phone: "+8801612345678",
    vehicle: "Toyota Premio",
    vehiclePlate: "DHAKA METRO-GA 29-7710",
    licenseNumber: "DL-DHK-774120",
    nidNumber: "1996261900123",
    kycStatus: "submitted",
  });

  const existingCompleted = await Ride.countDocuments({
    rider: rider._id,
    status: "completed",
  });
  if (existingCompleted === 0) {
    const now = Date.now();
    await Ride.create([
      {
        rider: rider._id,
        driver: driver1._id,
        pickup: "Dhanmondi 27, Dhaka",
        destination: "Gulshan 1, Dhaka",
        pickupCoords: [90.3744, 23.7568],
        destinationCoords: [90.4168, 23.7807],
        pickupPoint: { type: "Point", coordinates: [90.3744, 23.7568] },
        vehicleType: "car",
        paymentMethod: "card",
        fare: 195,
        pickupOtp: "4821",
        status: "completed",
        riderActive: false,
        driverActive: false,
        history: [
          { status: "requested", at: new Date(now - 7200_000) },
          { status: "accepted", at: new Date(now - 7080_000) },
          { status: "picked_up", at: new Date(now - 6900_000) },
          { status: "in_transit", at: new Date(now - 6840_000) },
          { status: "completed", at: new Date(now - 5400_000) },
        ],
        ratings: {
          riderToDriver: {
            score: 5,
            comment: "Clean car, polite driver, arrived in 3 minutes.",
            at: new Date(now - 5300_000),
          },
          driverToRider: {
            score: 5,
            comment: "Ready at pickup point, great trip!",
            at: new Date(now - 5250_000),
          },
        },
      },
      {
        rider: rider._id,
        driver: driver2._id,
        pickup: "Banani 11, Dhaka",
        destination: "Dhaka Airport, Dhaka",
        pickupCoords: [90.4011, 23.7937],
        destinationCoords: [90.4006, 23.8513],
        pickupPoint: { type: "Point", coordinates: [90.4011, 23.7937] },
        vehicleType: "premier",
        paymentMethod: "wallet",
        promoCode: "DHAKA20",
        discount: 64,
        fare: 256,
        pickupOtp: "9174",
        status: "completed",
        riderActive: false,
        driverActive: false,
        history: [
          { status: "requested", at: new Date(now - 86400_000) },
          { status: "accepted", at: new Date(now - 86200_000) },
          { status: "picked_up", at: new Date(now - 85900_000) },
          { status: "in_transit", at: new Date(now - 85800_000) },
          { status: "completed", at: new Date(now - 84000_000) },
        ],
        ratings: {
          riderToDriver: {
            score: 4,
            comment: "Smooth ride to Terminal 2.",
            at: new Date(now - 83800_000),
          },
        },
      },
    ]);

    await AuditLog.create({
      actor: admin._id,
      action: "driver.kyc_verified",
      targetUser: driver1._id,
      details: 'status=active, kyc=verified, notes="Demo verification"',
    });
  }

  console.log("Demo data ready! Accounts (password: DemoPass123!):");
  console.log("  Admin:          admin@rido.demo");
  console.log("  Rider:          rider@rido.demo");
  console.log("  Online Drivers: driver1@rido.demo, driver2@rido.demo");
  console.log("  Pending Driver: pending.driver@rido.demo");
  await mongoose.disconnect();
}

seedDemo().catch((err) => {
  console.error("Failed to seed demo data:", err);
  process.exitCode = 1;
  void mongoose.disconnect();
});
