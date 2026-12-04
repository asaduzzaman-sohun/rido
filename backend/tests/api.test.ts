import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../src/app";
import { AuditLog, Ride, User } from "../src/db/models";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-that-is-at-least-32-chars-long";

let mongo: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Ride.init()]);
  app = createApp({ enableRateLimit: false });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Ride.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

async function registerUser(
  role: "rider" | "driver",
  email: string,
  extra: Record<string, unknown> = {},
) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({
      name: role === "rider" ? "Test Rider" : "Test Driver",
      email,
      password: "Password123!",
      role,
      ...extra,
    });
  return res;
}

async function createAdminToken() {
  await User.create({
    name: "Admin",
    email: "admin@rido.test",
    passwordHash: await bcrypt.hash("AdminPass123!", 10),
    role: "admin",
    status: "active",
  });
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "admin@rido.test", password: "AdminPass123!" });
  return login.body.token as string;
}

describe("System & Docs endpoints", () => {
  it("returns health, readiness, request ID, and OpenAPI spec", async () => {
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body.status).toBe("ok");
    expect(health.headers["x-request-id"]).toBeTruthy();

    const ready = await request(app).get("/api/ready");
    expect(ready.status).toBe(200);
    expect(ready.body).toEqual({ status: "ready", db: "connected" });

    const spec = await request(app).get("/api/openapi.json");
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe("3.0.3");
    expect(spec.body.paths["/rides"]).toBeTruthy();
  });

  it("returns structured 404 for unknown endpoints", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("NOT_FOUND");
    expect(res.body.message).toBe("Endpoint not found");
    expect(res.body.requestId).toBeTruthy();
  });
});

describe("Auth & Account management", () => {
  it("registers active rider and pending driver, rejects duplicate email", async () => {
    const rider = await registerUser("rider", "rider@rido.test");
    expect(rider.status).toBe(201);
    expect(rider.body.user.status).toBe("active");
    expect(rider.body.token).toBeTruthy();

    const dup = await registerUser("rider", "rider@rido.test");
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("CONFLICT");

    const driver = await registerUser("driver", "driver@rido.test", {
      vehicle: "Toyota Axio",
    });
    expect(driver.status).toBe(201);
    expect(driver.body.user.status).toBe("pending");
  });

  it("invalidates previous JWT after password change", async () => {
    const reg = await registerUser("rider", "pw@rido.test");
    const oldToken = reg.body.token as string;

    const changed = await request(app)
      .patch("/api/me/password")
      .set("Authorization", `Bearer ${oldToken}`)
      .send({ currentPassword: "Password123!", newPassword: "NewPassword123!" });
    expect(changed.status).toBe(200);
    const newToken = changed.body.token as string;
    expect(newToken).not.toBe(oldToken);

    const withOld = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(withOld.status).toBe(401);

    const withNew = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${newToken}`);
    expect(withNew.status).toBe(200);
  });

  it("rejects extra unknown fields on strict schemas", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Sneaky",
        email: "sneaky@rido.test",
        password: "Password123!",
        role: "rider",
        status: "active",
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("enforces auth rate limiting when enabled", async () => {
    const limitedApp = createApp({
      enableRateLimit: true,
      authRateLimitMax: 2,
      rateLimitMax: 50,
    });
    for (let i = 0; i < 2; i++) {
      await request(limitedApp)
        .post("/api/auth/login")
        .send({ email: "nobody@rido.test", password: "wrong" });
    }
    const third = await request(limitedApp)
      .post("/api/auth/login")
      .send({ email: "nobody@rido.test", password: "wrong" });
    expect(third.status).toBe(429);
    expect(third.body.code).toBe("RATE_LIMITED");
  });
});

describe("Ride lifecycle, concurrency, earnings & admin", () => {
  it("estimates flat and GPS fares", async () => {
    const rider = await registerUser("rider", "est@rido.test");
    const token = rider.body.token as string;

    const flat = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ pickup: "Dhanmondi", destination: "Gulshan" });
    expect(flat.status).toBe(200);
    expect(flat.body.fare).toBe(150);

    const gps = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({
        pickup: "Dhanmondi",
        destination: "Gulshan",
        pickupCoords: [90.3742, 23.7461],
        destinationCoords: [90.4125, 23.7925],
      });
    expect(gps.status).toBe(200);
    expect(gps.body.fare).toBeGreaterThan(65);
  });

  it("runs full ride lifecycle, enforces concurrency, and calculates earnings & analytics", async () => {
    const adminToken = await createAdminToken();
    const riderReg = await registerUser("rider", "r1@rido.test");
    const d1Reg = await registerUser("driver", "d1@rido.test", {
      vehicle: "Honda Civic",
    });
    const d2Reg = await registerUser("driver", "d2@rido.test", {
      vehicle: "Toyota Corolla",
    });

    const riderToken = riderReg.body.token as string;
    const d1Token = d1Reg.body.token as string;
    const d2Token = d2Reg.body.token as string;

    // Approve both drivers
    for (const driverId of [d1Reg.body.user._id, d2Reg.body.user._id]) {
      const approve = await request(app)
        .patch(`/api/admin/users/${driverId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "active" });
      expect(approve.status).toBe(200);
    }

    // Both drivers go online
    for (const dt of [d1Token, d2Token]) {
      const online = await request(app)
        .patch("/api/me/availability")
        .set("Authorization", `Bearer ${dt}`)
        .send({ online: true });
      expect(online.status).toBe(200);
      expect(online.body.online).toBe(true);
    }

    // Rider books a ride
    const created = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderToken}`)
      .send({
        pickup: "Banani",
        destination: "Uttara",
        paymentMethod: "cash",
      });
    expect(created.status).toBe(201);
    const rideId = created.body._id as string;

    // Rider cannot book a second active ride
    const second = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderToken}`)
      .send({ pickup: "Mirpur", destination: "Motijheel" });
    expect(second.status).toBe(409);

    // Driver 1 rejects; ride stays available to Driver 2
    const rej = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set("Authorization", `Bearer ${d1Token}`)
      .send({ status: "rejected" });
    expect(rej.status).toBe(200);

    const d1Incoming = await request(app)
      .get("/api/rides/incoming")
      .set("Authorization", `Bearer ${d1Token}`);
    expect(d1Incoming.body).toHaveLength(0);

    const d2Incoming = await request(app)
      .get("/api/rides/incoming")
      .set("Authorization", `Bearer ${d2Token}`);
    expect(d2Incoming.body).toHaveLength(1);

    // Driver 2 accepts
    const accepted = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set("Authorization", `Bearer ${d2Token}`)
      .send({ status: "accepted" });
    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe("accepted");

    // Admin cannot suspend driver while on an active ride
    const suspendBusy = await request(app)
      .patch(`/api/admin/users/${d2Reg.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "suspended" });
    expect(suspendBusy.status).toBe(409);

    // Driver 2 updates live location
    const loc = await request(app)
      .patch(`/api/rides/${rideId}/location`)
      .set("Authorization", `Bearer ${d2Token}`)
      .send({ lng: 90.4043, lat: 23.7937 });
    expect(loc.status).toBe(200);
    expect(loc.body.driverLocation).toEqual({ lng: 90.4043, lat: 23.7937 });

    // Invalid jump directly to completed should fail
    const badJump = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set("Authorization", `Bearer ${d2Token}`)
      .send({ status: "completed" });
    expect(badJump.status).toBe(409);

    // Progress: picked_up (requires valid rider OTP) -> in_transit -> completed
    const rideOtp = created.body.pickupOtp as string;
    const wrongOtp = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set("Authorization", `Bearer ${d2Token}`)
      .send({ status: "picked_up", otp: "0000" });
    expect(wrongOtp.status).toBe(400);

    for (const payload of [
      { status: "picked_up", otp: rideOtp },
      { status: "in_transit" },
      { status: "completed" },
    ]) {
      const step = await request(app)
        .patch(`/api/rides/${rideId}/status`)
        .set("Authorization", `Bearer ${d2Token}`)
        .send(payload);
      expect(step.status).toBe(200);
      expect(step.body.status).toBe(payload.status);
    }

    // Driver 2 earnings should reflect BDT 150
    const earnings = await request(app)
      .get("/api/earnings")
      .set("Authorization", `Bearer ${d2Token}`);
    expect(earnings.status).toBe(200);
    expect(earnings.body.total).toBe(150);
    expect(earnings.body.daily).toBe(150);

    // Admin analytics
    const analytics = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.rideCount).toBe(1);
    expect(analytics.body.revenue).toBe(150);
    expect(analytics.body.activeDrivers).toBe(2);
  });

  it("allows rider to cancel requested ride and prevents concurrent double accept", async () => {
    const adminToken = await createAdminToken();
    const riderReg = await registerUser("rider", "r2@rido.test");
    const d1Reg = await registerUser("driver", "d3@rido.test");
    const d2Reg = await registerUser("driver", "d4@rido.test");

    for (const id of [d1Reg.body.user._id, d2Reg.body.user._id]) {
      await request(app)
        .patch(`/api/admin/users/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "active" });
    }
    for (const tok of [d1Reg.body.token, d2Reg.body.token]) {
      await request(app)
        .patch("/api/me/availability")
        .set("Authorization", `Bearer ${tok}`)
        .send({ online: true });
    }

    // Rider cancels a requested ride
    const r1 = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ pickup: "Farmgate", destination: "Shahbagh" });
    const cancelled = await request(app)
      .patch(`/api/rides/${r1.body._id}/status`)
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ status: "cancelled" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("cancelled");

    // Concurrent accept test: only one driver succeeds
    const r2 = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ pickup: "Mirpur 10", destination: "Mohakhali" });

    const [a1, a2] = await Promise.all([
      request(app)
        .patch(`/api/rides/${r2.body._id}/status`)
        .set("Authorization", `Bearer ${d1Reg.body.token}`)
        .send({ status: "accepted" }),
      request(app)
        .patch(`/api/rides/${r2.body._id}/status`)
        .set("Authorization", `Bearer ${d2Reg.body.token}`)
        .send({ status: "accepted" }),
    ]);

    const statuses = [a1.status, a2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });
});

describe("Geo-based driver matching", () => {
  it("matches nearby online drivers sorted by distance and sorts incoming offers by proximity", async () => {
    const adminToken = await createAdminToken();
    const rider1 = await registerUser("rider", "geo-r1@rido.test");
    const rider2 = await registerUser("rider", "geo-r2@rido.test");
    const nearDriver = await registerUser("driver", "near@rido.test", {
      vehicle: "Toyota Prius",
    });
    const farDriver = await registerUser("driver", "far@rido.test", {
      vehicle: "Honda Fit",
    });

    for (const id of [nearDriver.body.user._id, farDriver.body.user._id]) {
      await request(app)
        .patch(`/api/admin/users/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "active" });
    }
    for (const tok of [nearDriver.body.token, farDriver.body.token]) {
      await request(app)
        .patch("/api/me/availability")
        .set("Authorization", `Bearer ${tok}`)
        .send({ online: true });
    }

    // Near driver at Dhanmondi (90.3744, 23.7568)
    const loc1 = await request(app)
      .patch("/api/me/location")
      .set("Authorization", `Bearer ${nearDriver.body.token}`)
      .send({ lng: 90.3744, lat: 23.7568 });
    expect(loc1.status).toBe(200);
    expect(loc1.body.location).toEqual({ lng: 90.3744, lat: 23.7568 });

    // Far driver at Dhaka Airport (90.4006, 23.8513) (~10.8 km away)
    const loc2 = await request(app)
      .patch("/api/me/location")
      .set("Authorization", `Bearer ${farDriver.body.token}`)
      .send({ lng: 90.4006, lat: 23.8513 });
    expect(loc2.status).toBe(200);

    // Rider queries nearby drivers within 5 km of Farmgate (90.3891, 23.7574)
    const nearby5 = await request(app)
      .get("/api/rides/nearby-drivers")
      .query({ lng: 90.3891, lat: 23.7574, radiusKm: 5 })
      .set("Authorization", `Bearer ${rider1.body.token}`);
    expect(nearby5.status).toBe(200);
    expect(nearby5.body.count).toBe(1);
    expect(nearby5.body.drivers[0]._id).toBe(nearDriver.body.user._id);
    expect(nearby5.body.drivers[0].distanceKm).toBeLessThan(3);
    expect(nearby5.body.drivers[0].etaMinutes).toBeGreaterThanOrEqual(2);

    // Rider queries within 15 km: both drivers returned, closest first
    const nearby15 = await request(app)
      .get("/api/rides/nearby-drivers")
      .query({ lng: 90.3891, lat: 23.7574, radiusKm: 15 })
      .set("Authorization", `Bearer ${rider1.body.token}`);
    expect(nearby15.status).toBe(200);
    expect(nearby15.body.count).toBe(2);
    expect(nearby15.body.drivers[0]._id).toBe(nearDriver.body.user._id);
    expect(nearby15.body.drivers[1]._id).toBe(farDriver.body.user._id);

    // Create a far ride (Airport -> Banani) first, then a near ride (Farmgate -> Gulshan)
    const farRide = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider1.body.token}`)
      .send({
        pickup: "Dhaka Airport, Dhaka",
        destination: "Banani 11, Dhaka",
        pickupCoords: [90.4006, 23.8513],
        destinationCoords: [90.4011, 23.7937],
      });
    expect(farRide.status).toBe(201);

    const nearRide = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider2.body.token}`)
      .send({
        pickup: "Farmgate, Dhaka",
        destination: "Gulshan 1, Dhaka",
        pickupCoords: [90.3891, 23.7574],
        destinationCoords: [90.4168, 23.7807],
      });
    expect(nearRide.status).toBe(201);

    // Near driver's incoming offers should put Farmgate ride first with distanceKm
    const incoming = await request(app)
      .get("/api/rides/incoming")
      .query({ radiusKm: 15 })
      .set("Authorization", `Bearer ${nearDriver.body.token}`);
    expect(incoming.status).toBe(200);
    expect(incoming.body).toHaveLength(2);
    expect(incoming.body[0]._id).toBe(nearRide.body._id);
    expect(incoming.body[0].distanceKm).toBeLessThan(incoming.body[1].distanceKm);

    // Tighter radius (5 km) filters out the far airport ride
    const tightIncoming = await request(app)
      .get("/api/rides/incoming")
      .query({ radiusKm: 5 })
      .set("Authorization", `Bearer ${nearDriver.body.token}`);
    expect(tightIncoming.status).toBe(200);
    expect(tightIncoming.body).toHaveLength(1);
    expect(tightIncoming.body[0]._id).toBe(nearRide.body._id);
  });
});

describe("Two-way ratings & reviews", () => {
  it("supports rider and driver ratings on completed rides, prevents duplicates, and aggregates averages", async () => {
    const adminToken = await createAdminToken();
    const riderReg = await registerUser("rider", "rate-r@rido.test");
    const driverReg = await registerUser("driver", "rate-d@rido.test", {
      vehicle: "Suzuki Swift",
    });

    await request(app)
      .patch(`/api/admin/users/${driverReg.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "active" });
    await request(app)
      .patch("/api/me/availability")
      .set("Authorization", `Bearer ${driverReg.body.token}`)
      .send({ online: true });

    // Create ride 1
    const ride1 = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ pickup: "Dhanmondi", destination: "Banani" });

    // Cannot rate before completion
    const tooEarly = await request(app)
      .post(`/api/rides/${ride1.body._id}/rating`)
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ score: 5, comment: "Great" });
    expect(tooEarly.status).toBe(404); // no driver assigned yet

    // Complete ride 1
    for (const payload of [
      { status: "accepted" },
      { status: "picked_up", otp: ride1.body.pickupOtp },
      { status: "in_transit" },
      { status: "completed" },
    ]) {
      await request(app)
        .patch(`/api/rides/${ride1.body._id}/status`)
        .set("Authorization", `Bearer ${driverReg.body.token}`)
        .send(payload);
    }

    // Rider rates driver 5 stars
    const r2d = await request(app)
      .post(`/api/rides/${ride1.body._id}/rating`)
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ score: 5, comment: "Smooth and punctual ride" });
    expect(r2d.status).toBe(201);
    expect(r2d.body.ratings.riderToDriver.score).toBe(5);
    expect(r2d.body.driver.ratingAvg).toBe(5);
    expect(r2d.body.driver.ratingCount).toBe(1);

    // Duplicate rating rejected
    const dupRate = await request(app)
      .post(`/api/rides/${ride1.body._id}/rating`)
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ score: 3, comment: "Changing mind" });
    expect(dupRate.status).toBe(409);

    // Driver rates rider 4 stars
    const d2r = await request(app)
      .post(`/api/rides/${ride1.body._id}/rating`)
      .set("Authorization", `Bearer ${driverReg.body.token}`)
      .send({ score: 4, comment: "Polite passenger" });
    expect(d2r.status).toBe(201);
    expect(d2r.body.ratings.driverToRider.score).toBe(4);
    expect(d2r.body.rider.ratingAvg).toBe(4);

    // Complete a second ride and rate driver 3 stars -> average should be 4.0
    const ride2 = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ pickup: "Gulshan", destination: "Uttara" });
    for (const payload of [
      { status: "accepted" },
      { status: "picked_up", otp: ride2.body.pickupOtp },
      { status: "in_transit" },
      { status: "completed" },
    ]) {
      await request(app)
        .patch(`/api/rides/${ride2.body._id}/status`)
        .set("Authorization", `Bearer ${driverReg.body.token}`)
        .send(payload);
    }
    const r2dSecond = await request(app)
      .post(`/api/rides/${ride2.body._id}/rating`)
      .set("Authorization", `Bearer ${riderReg.body.token}`)
      .send({ score: 3, comment: "Traffic delay" });
    expect(r2dSecond.status).toBe(201);
    expect(r2dSecond.body.driver.ratingAvg).toBe(4);
    expect(r2dSecond.body.driver.ratingCount).toBe(2);

    // Fetch driver reviews endpoint
    const reviews = await request(app)
      .get(`/api/users/${driverReg.body.user._id}/reviews`)
      .set("Authorization", `Bearer ${riderReg.body.token}`);
    expect(reviews.status).toBe(200);
    expect(reviews.body.ratingAvg).toBe(4);
    expect(reviews.body.ratingCount).toBe(2);
    expect(reviews.body.items).toHaveLength(2);
    expect(reviews.body.items[0].byName).toBe("Test Rider");
  });
});

describe("Vehicle tiers, promo codes & pickup OTP", () => {
  it("calculates tier-specific fares, applies promo discounts, rejects invalid promos, and generates 4-digit OTP", async () => {
    const rider = await registerUser("rider", "tier@rido.test");
    const token = rider.body.token as string;
    const coords = {
      pickup: "Dhanmondi 27, Dhaka",
      destination: "Gulshan 1, Dhaka",
      pickupCoords: [90.3744, 23.7568],
      destinationCoords: [90.4168, 23.7807],
    };

    const bike = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "bike" });
    const car = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "car" });
    const premier = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "premier" });

    expect(bike.status).toBe(200);
    expect(car.status).toBe(200);
    expect(premier.status).toBe(200);
    expect(bike.body.fare).toBeLessThan(car.body.fare);
    expect(car.body.fare).toBeLessThan(premier.body.fare);

    // Promo code DHAKA20 (20% off, max 80)
    const discounted = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "car", promoCode: "dhaka20" });
    expect(discounted.status).toBe(200);
    expect(discounted.body.promoCode).toBe("DHAKA20");
    expect(discounted.body.discount).toBeGreaterThan(0);
    expect(discounted.body.fare).toBe(car.body.fare - discounted.body.discount);

    // Invalid promo code rejected
    const badPromo = await request(app)
      .post("/api/rides/estimate")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "car", promoCode: "FAKE99" });
    expect(badPromo.status).toBe(400);

    // Booking saves vehicleType, discount, promoCode, and 4-digit pickupOtp
    const booked = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...coords, vehicleType: "premier", promoCode: "RIDO50" });
    expect(booked.status).toBe(201);
    expect(booked.body.vehicleType).toBe("premier");
    expect(booked.body.promoCode).toBe("RIDO50");
    expect(booked.body.discount).toBe(50);
    expect(booked.body.pickupOtp).toMatch(/^\d{4}$/);
  });
});

describe("Password reset, Driver KYC & Admin Audit Logs", () => {
  it("resets password with valid token, invalidates old JWT, and rejects bad token", async () => {
    const reg = await registerUser("rider", "reset@rido.test");
    const oldToken = reg.body.token as string;

    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "reset@rido.test" });
    expect(forgot.status).toBe(200);
    expect(forgot.body.devResetToken).toBeTruthy();

    // Bad token fails
    const bad = await request(app)
      .post("/api/auth/reset-password")
      .send({
        email: "reset@rido.test",
        token: "WRONGCODE",
        newPassword: "BrandNewPassword1!",
      });
    expect(bad.status).toBe(400);

    // Valid token succeeds
    const ok = await request(app)
      .post("/api/auth/reset-password")
      .send({
        email: "reset@rido.test",
        token: forgot.body.devResetToken,
        newPassword: "BrandNewPassword1!",
      });
    expect(ok.status).toBe(200);

    // Old JWT is invalidated
    const stale = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(stale.status).toBe(401);

    // Login works with new password
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "reset@rido.test", password: "BrandNewPassword1!" });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  it("allows pending driver to submit KYC, admin to verify & log audit trail, and returns enriched analytics", async () => {
    const adminToken = await createAdminToken();
    const driver = await registerUser("driver", "kyc@rido.test");
    expect(driver.body.user.kycStatus).toBe("not_submitted");

    // Pending driver submits KYC
    const kyc = await request(app)
      .patch("/api/me/kyc")
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({
        vehicle: "Toyota Premio",
        vehiclePlate: "DHAKA METRO-GA 12-3456",
        licenseNumber: "DL-BD-987654",
        nidNumber: "1995261234567",
      });
    expect(kyc.status).toBe(200);
    expect(kyc.body.kycStatus).toBe("submitted");

    // Admin approves driver + verifies KYC
    const verify = await request(app)
      .patch(`/api/admin/users/${driver.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "active", kycStatus: "verified", kycNotes: "Docs valid" });
    expect(verify.status).toBe(200);
    expect(verify.body.status).toBe("active");
    expect(verify.body.kycStatus).toBe("verified");

    // Audit log records the admin action
    const logs = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.items).toHaveLength(1);
    expect(logs.body.items[0].action).toBe("driver.kyc_verified");
    expect(logs.body.items[0].targetUser.email).toBe("kyc@rido.test");

    // Enriched analytics
    const analytics = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.totalUsers).toBe(2);
    expect(analytics.body.pendingDrivers).toBe(0);
    expect(analytics.body.completedRides).toBe(0);
  });
});

describe("Security & Dispatch regression fixes (B1-B10)", () => {
  it("hides OTP & rider phone from incoming offers, matches vehicleType, and enforces GPS freshness", async () => {
    const adminToken = await createAdminToken();
    const rider = await registerUser("rider", "sec-r@rido.test", {
      phone: "+8801711112222",
    });
    const carDriver = await registerUser("driver", "car-d@rido.test", {
      vehicle: "Toyota Axio",
      vehicleType: "car",
    });
    const bikeDriver = await registerUser("driver", "bike-d@rido.test", {
      vehicle: "Yamaha FZ",
      vehicleType: "bike",
    });

    for (const id of [carDriver.body.user._id, bikeDriver.body.user._id]) {
      await request(app)
        .patch(`/api/admin/users/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "active" });
    }
    for (const tok of [carDriver.body.token, bikeDriver.body.token]) {
      await request(app)
        .patch("/api/me/availability")
        .set("Authorization", `Bearer ${tok}`)
        .send({ online: true });
      await request(app)
        .patch("/api/me/location")
        .set("Authorization", `Bearer ${tok}`)
        .send({ lng: 90.38, lat: 23.757 });
    }

    // Rider requests a Bike ride
    const bikeRide = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider.body.token}`)
      .send({
        pickup: "Dhanmondi 27, Dhaka",
        destination: "Gulshan 1, Dhaka",
        pickupCoords: [90.3744, 23.7568],
        destinationCoords: [90.4168, 23.7807],
        vehicleType: "bike",
      });
    expect(bikeRide.status).toBe(201);

    // Car driver must NOT see bike ride
    const carIncoming = await request(app)
      .get("/api/rides/incoming")
      .set("Authorization", `Bearer ${carDriver.body.token}`);
    expect(carIncoming.body).toHaveLength(0);

    // Bike driver sees bike ride WITHOUT pickupOtp and WITHOUT rider phone
    const bikeIncoming = await request(app)
      .get("/api/rides/incoming")
      .set("Authorization", `Bearer ${bikeDriver.body.token}`);
    expect(bikeIncoming.body).toHaveLength(1);
    expect(bikeIncoming.body[0].pickupOtp).toBeUndefined();
    expect(bikeIncoming.body[0].rider.phone).toBeUndefined();

    // Stale driver GPS (older than 15 min) excluded from nearby-drivers
    await User.updateOne(
      { _id: bikeDriver.body.user._id },
      { $set: { locationUpdatedAt: new Date(Date.now() - 60 * 60 * 1000) } },
    );
    const nearbyBikes = await request(app)
      .get("/api/rides/nearby-drivers")
      .query({ lng: 90.3744, lat: 23.7568, vehicleType: "bike" })
      .set("Authorization", `Bearer ${rider.body.token}`);
    expect(nearbyBikes.body.count).toBe(0);
  });

  it("blocks login & revokes sessions for blocked users, protects KYC integrity, and supports admin force-cancel", async () => {
    const adminToken = await createAdminToken();
    const rider = await registerUser("rider", "blk-r@rido.test");
    const driver = await registerUser("driver", "blk-d@rido.test");

    // Admin cannot verify KYC before submission
    const badVerify = await request(app)
      .patch(`/api/admin/users/${driver.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ kycStatus: "verified" });
    expect(badVerify.status).toBe(400);

    // Activate driver, go online, book + accept ride, then admin force-cancels stuck ride
    await request(app)
      .patch(`/api/admin/users/${driver.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "active" });
    await request(app)
      .patch("/api/me/availability")
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ online: true });

    const ride = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider.body.token}`)
      .send({ pickup: "Mirpur", destination: "Banani" });
    await request(app)
      .patch(`/api/rides/${ride.body._id}/status`)
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ status: "accepted" });

    const forced = await request(app)
      .patch(`/api/admin/rides/${ride.body._id}/cancel`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Driver unresponsive" });
    expect(forced.status).toBe(200);
    expect(forced.body.status).toBe("cancelled");
    expect(forced.body.cancelledBy).toBe("admin");

    // Active driver editing KYC goes back to pending + offline
    const kycEdit = await request(app)
      .patch("/api/me/kyc")
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({
        vehicle: "New Car",
        vehiclePlate: "DHAKA-99",
        licenseNumber: "DL-12345",
        nidNumber: "1995123456789",
      });
    expect(kycEdit.status).toBe(200);
    expect(kycEdit.body.status).toBe("pending");
    expect(kycEdit.body.online).toBe(false);

    // Blocking rider revokes existing JWT and blocks new logins
    await request(app)
      .patch(`/api/admin/users/${rider.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "blocked" });
    const oldSession = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${rider.body.token}`);
    expect(oldSession.status).toBe(401);

    const blockedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "blk-r@rido.test", password: "Password123!" });
    expect(blockedLogin.status).toBe(403);
  });

  it("enforces per-rider promo usage cap (WELCOME max 1)", async () => {
    const adminToken = await createAdminToken();
    const rider = await registerUser("rider", "promo-r@rido.test");
    const driver = await registerUser("driver", "promo-d@rido.test");
    await request(app)
      .patch(`/api/admin/users/${driver.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "active" });
    await request(app)
      .patch("/api/me/availability")
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ online: true });

    const first = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider.body.token}`)
      .send({ pickup: "A", destination: "B", promoCode: "WELCOME" });
    expect(first.status).toBe(201);
    for (const payload of [
      { status: "accepted" },
      { status: "picked_up", otp: first.body.pickupOtp },
      { status: "in_transit" },
      { status: "completed" },
    ]) {
      await request(app)
        .patch(`/api/rides/${first.body._id}/status`)
        .set("Authorization", `Bearer ${driver.body.token}`)
        .send(payload);
    }

    const second = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider.body.token}`)
      .send({ pickup: "C", destination: "D", promoCode: "WELCOME" });
    expect(second.status).toBe(400);
  });

  it("revokes JWT on logout and locks pickup OTP after 5 failed guesses", async () => {
    const adminToken = await createAdminToken();
    const rider = await registerUser("rider", "logout-r@rido.test");
    const driver = await registerUser("driver", "otp-lock-d@rido.test");

    await request(app)
      .patch(`/api/admin/users/${driver.body.user._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "active" });
    await request(app)
      .patch("/api/me/availability")
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ online: true });

    const ride = await request(app)
      .post("/api/rides")
      .set("Authorization", `Bearer ${rider.body.token}`)
      .send({ pickup: "Mirpur 10", destination: "Farmgate" });
    await request(app)
      .patch(`/api/rides/${ride.body._id}/status`)
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ status: "accepted" });

    for (let i = 0; i < 5; i++) {
      const wrong = await request(app)
        .patch(`/api/rides/${ride.body._id}/status`)
        .set("Authorization", `Bearer ${driver.body.token}`)
        .send({ status: "picked_up", otp: "0000" });
      expect(wrong.status).toBe(400);
    }

    // 6th attempt even with real OTP is locked out (429)
    const locked = await request(app)
      .patch(`/api/rides/${ride.body._id}/status`)
      .set("Authorization", `Bearer ${driver.body.token}`)
      .send({ status: "picked_up", otp: ride.body.pickupOtp });
    expect(locked.status).toBe(429);

    // Server-side logout revokes token immediately
    const out = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${rider.body.token}`);
    expect(out.status).toBe(200);

    const afterLogout = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${rider.body.token}`);
    expect(afterLogout.status).toBe(401);
  });
});
