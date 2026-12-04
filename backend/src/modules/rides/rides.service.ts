import { HttpError } from "../../core/errors/httpError";
import type { RealtimeNotifier } from "../../core/realtime/socket";
import { escapeSearch } from "../../core/validation/common.schema";
import {
  openOfferParticipants,
  participants,
  Ride,
  User,
  type Account,
  type VehicleType,
} from "../../db/models";
import {
  assertPaymentMethodAllowed,
  calculateQuote,
  coarsenCoordinate,
  estimateEtaMinutes,
  generatePickupOtp,
  haversineKm,
  maskDriverDisplayName,
  MAX_OTP_ATTEMPTS,
  previousRideStateForProgress,
  PROMOS,
  summarizeEarningsSeries,
  verifyPickupOtpConstantTime,
} from "./rides.domain";
import type {
  DriverRideLocationInput,
  NearbyDriversQuery,
  RideListQuery,
  RideRatingInput,
  RideStatusUpdateInput,
  TripRequestInput,
} from "./rides.schema";
import { serializeRideForRole } from "./rides.serializer";

function rideScopeForAccount(user: Account): Record<string, unknown> {
  if (user.role === "rider") return { rider: user._id };
  if (user.role === "driver") return { driver: user._id };
  return {};
}

export class RidesService {
  constructor(private readonly realtime: RealtimeNotifier) {}

  estimateFare(input: TripRequestInput) {
    return calculateQuote(input);
  }

  async findNearbyAvailableDrivers(
    coords: [number, number],
    radiusKm: number,
    vehicleType?: VehicleType,
    limit = 20,
  ) {
    const maxAgeMin = Number(process.env.DRIVER_LOCATION_MAX_AGE_MINUTES ?? 15);
    const freshSince = new Date(Date.now() - maxAgeMin * 60 * 1000);
    const busyDriverIds = await Ride.distinct("driver", {
      driverActive: true,
      driver: { $ne: null },
    });

    const drivers = await User.aggregate<{
      _id: unknown;
      name: string;
      vehicle: string;
      vehicleType?: VehicleType;
      ratingAvg?: number;
      ratingCount?: number;
      location?: { coordinates?: [number, number] };
      distanceMeters: number;
    }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates: coords },
          distanceField: "distanceMeters",
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: {
            role: "driver",
            status: "active",
            online: true,
            locationUpdatedAt: { $gte: freshSince },
            ...(vehicleType ? { vehicleType } : {}),
            _id: { $nin: busyDriverIds },
          },
        },
      },
      { $limit: limit },
      {
        $project: {
          name: 1,
          vehicle: 1,
          vehicleType: 1,
          ratingAvg: 1,
          ratingCount: 1,
          location: 1,
          distanceMeters: 1,
        },
      },
    ]);

    return drivers.map((d) => {
      const distanceKm = Math.round((d.distanceMeters / 1000) * 100) / 100;
      const c = d.location?.coordinates;
      return {
        _id: String(d._id),
        name: d.name,
        vehicle: d.vehicle,
        vehicleType: d.vehicleType ?? "car",
        ratingAvg: d.ratingAvg ?? 0,
        ratingCount: d.ratingCount ?? 0,
        distanceKm,
        etaMinutes: estimateEtaMinutes(distanceKm),
        location: c && c.length === 2 ? { lng: c[0], lat: c[1] } : undefined,
      };
    });
  }

  async listNearbyDrivers(viewer: Account, q: NearbyDriversQuery) {
    const effectiveRadius =
      viewer.role === "admin" ? q.radiusKm : Math.min(q.radiusKm, 15);
    const rawDrivers = await this.findNearbyAvailableDrivers(
      [q.lng, q.lat],
      effectiveRadius,
      q.vehicleType,
    );
    const drivers =
      viewer.role === "admin"
        ? rawDrivers
        : rawDrivers.map((d) => ({
            ...d,
            name: maskDriverDisplayName(d.name),
            location: d.location
              ? {
                  lng: coarsenCoordinate(d.location.lng),
                  lat: coarsenCoordinate(d.location.lat),
                }
              : undefined,
          }));
    return { count: drivers.length, radiusKm: effectiveRadius, drivers };
  }

  async createRide(rider: Account, input: TripRequestInput) {
    assertPaymentMethodAllowed(input.paymentMethod, process.env);
    const pricing = calculateQuote(input);

    if (pricing.promoCode) {
      const rule = PROMOS[pricing.promoCode];
      const used = await Ride.countDocuments({
        rider: rider._id,
        promoCode: pricing.promoCode,
        status: { $ne: "cancelled" },
      });
      if (used >= rule.maxUsesPerRider) {
        throw new HttpError(
          400,
          `Promo ${pricing.promoCode} usage limit (${rule.maxUsesPerRider}) reached`,
        );
      }
    }

    const ride = await Ride.create({
      ...input,
      ...(input.pickupCoords
        ? {
            pickupPoint: { type: "Point", coordinates: input.pickupCoords },
          }
        : {}),
      rider: rider._id,
      vehicleType: pricing.vehicleType,
      promoCode: pricing.promoCode,
      discount: pricing.discount,
      fare: pricing.fare,
      pickupOtp: generatePickupOtp(),
      paymentStatus: "pending",
      status: "requested",
      riderActive: true,
      driverActive: false,
      history: [{ status: "requested", at: new Date() }],
    });

    if (input.pickupCoords) {
      const nearby = await this.findNearbyAvailableDrivers(
        input.pickupCoords,
        10,
        pricing.vehicleType,
        15,
      );
      if (nearby.length > 0) {
        this.realtime.notify(String(rider._id), ...nearby.map((d) => d._id));
      } else {
        this.realtime.notify("drivers", String(rider._id));
      }
    } else {
      this.realtime.notify("drivers", String(rider._id));
    }

    return ride.populate(participants);
  }

  async listIncomingOffers(driver: Account, radiusKm: number) {
    if (!driver.online) return [];

    const rides = await Ride.find({
      status: "requested",
      vehicleType: driver.vehicleType ?? "car",
      rejectedBy: { $ne: driver._id },
    })
      .select("-rejectedBy -pickupOtp")
      .sort({ createdAt: 1 })
      .limit(30)
      .populate(openOfferParticipants);

    const driverCoords = driver.location?.coordinates;
    if (!driverCoords || driverCoords.length !== 2) {
      return rides;
    }

    const origin: [number, number] = [driverCoords[0], driverCoords[1]];
    return rides
      .map((ride) => {
        const obj = ride.toObject();
        const pc = obj.pickupCoords;
        if (pc && pc.length === 2) {
          const dist =
            Math.round(haversineKm(origin, [pc[0], pc[1]]) * 100) / 100;
          return {
            ...obj,
            distanceKm: dist,
            etaMinutes: estimateEtaMinutes(dist),
          };
        }
        return obj;
      })
      .filter(
        (item) =>
          !("distanceKm" in item) ||
          (item as { distanceKm: number }).distanceKm <= radiusKm,
      )
      .sort((a, b) => {
        const da =
          "distanceKm" in a
            ? (a as { distanceKm: number }).distanceKm
            : Number.POSITIVE_INFINITY;
        const db =
          "distanceKm" in b
            ? (b as { distanceKm: number }).distanceKm
            : Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });
  }

  async getActiveRide(account: Account) {
    const ride = await Ride.findOne({
      ...rideScopeForAccount(account),
      riderActive: true,
    })
      .select("-rejectedBy")
      .populate(participants);
    return serializeRideForRole(ride, account.role);
  }

  async listRides(account: Account, q: RideListQuery) {
    const filter: Record<string, unknown> = {
      ...rideScopeForAccount(account),
    };
    if (q.status) filter.status = q.status;
    if (q.search) {
      const re = new RegExp(escapeSearch(q.search), "i");
      filter.$or = [{ pickup: re }, { destination: re }];
    }
    if (q.from || q.to) {
      filter.createdAt = {
        ...(q.from && { $gte: new Date(q.from) }),
        ...(q.to && {
          $lte: new Date(q.to.length === 10 ? q.to + "T23:59:59.999Z" : q.to),
        }),
      };
    }
    if (q.minFare !== undefined || q.maxFare !== undefined) {
      filter.fare = {
        ...(q.minFare !== undefined && { $gte: q.minFare }),
        ...(q.maxFare !== undefined && { $lte: q.maxFare }),
      };
    }
    if (account.role === "admin") {
      if (q.driver) filter.driver = q.driver;
      if (q.rider) filter.rider = q.rider;
    }

    const [items, total] = await Promise.all([
      Ride.find(filter)
        .select("-rejectedBy")
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * 10)
        .limit(10)
        .populate(participants),
      Ride.countDocuments(filter),
    ]);

    return {
      items: items.map((r) => serializeRideForRole(r, account.role)),
      total,
      page: q.page,
      pages: Math.ceil(total / 10),
    };
  }

  async getRideById(account: Account, rideId: string) {
    const ride = await Ride.findOne({
      _id: rideId,
      ...rideScopeForAccount(account),
    })
      .select("-rejectedBy")
      .populate(participants);
    if (!ride) throw new HttpError(404, "Ride not found");
    return serializeRideForRole(ride, account.role);
  }

  async updateActiveRideLocation(
    driver: Account,
    rideId: string,
    point: DriverRideLocationInput,
  ) {
    const ride = await Ride.findOneAndUpdate(
      {
        _id: rideId,
        driver: driver._id,
        driverActive: true,
      },
      { $set: { driverLocation: point } },
      { returnDocument: "after" },
    ).select("-rejectedBy");
    if (!ride) throw new HttpError(409, "No matching active ride");

    await User.updateOne(
      { _id: driver._id },
      {
        $set: {
          location: { type: "Point", coordinates: [point.lng, point.lat] },
          locationUpdatedAt: new Date(),
        },
      },
    );

    this.realtime.notify(String(ride.rider), String(driver._id));
    return serializeRideForRole(await ride.populate(participants), "driver");
  }

  async markCompletedRidePaid(rider: Account, rideId: string) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_SANDBOX_PAYMENTS !== "true"
    ) {
      throw new HttpError(
        400,
        "Unverified client payment confirmation is disabled in production.",
      );
    }
    const ride = await Ride.findOneAndUpdate(
      {
        _id: rideId,
        rider: rider._id,
        status: "completed",
        paymentStatus: "pending",
      },
      { $set: { paymentStatus: "paid" } },
      { returnDocument: "after" },
    ).select("-rejectedBy");

    if (!ride) {
      const existing = await Ride.findOne({
        _id: rideId,
        rider: rider._id,
      }).select("status paymentStatus");
      if (!existing) throw new HttpError(404, "Ride not found");
      if (existing.status !== "completed") {
        throw new HttpError(409, "Only completed rides can be paid");
      }
      throw new HttpError(409, "Ride is already paid");
    }

    this.realtime.notify(String(ride.rider), String(ride.driver ?? ""));
    return serializeRideForRole(await ride.populate(participants), "rider");
  }

  async submitRideRating(
    account: Account,
    rideId: string,
    input: RideRatingInput,
  ) {
    const isRider = account.role === "rider";
    const field = isRider ? "ratings.riderToDriver" : "ratings.driverToRider";
    const ownership = isRider
      ? { rider: account._id, driver: { $ne: null } }
      : { driver: account._id };

    const ride = await Ride.findOneAndUpdate(
      {
        _id: rideId,
        ...ownership,
        status: "completed",
        [`${field}.score`]: { $exists: false },
      },
      {
        $set: {
          [field]: { score: input.score, comment: input.comment, at: new Date() },
        },
      },
      { returnDocument: "after" },
    ).select("-rejectedBy");

    if (!ride) {
      const existing = await Ride.findOne({ _id: rideId, ...ownership }).select(
        "status ratings",
      );
      if (!existing) throw new HttpError(404, "Ride not found");
      if (existing.status !== "completed") {
        throw new HttpError(409, "Only completed rides can be rated");
      }
      throw new HttpError(409, "You have already rated this ride");
    }

    const targetId = isRider ? ride.driver : ride.rider;
    if (targetId) {
      const target = await User.findByIdAndUpdate(
        targetId,
        { $inc: { ratingSum: input.score, ratingCount: 1 } },
        { returnDocument: "after" },
      ).select("+ratingSum");
      if (target && target.ratingCount > 0) {
        const avg =
          Math.round((target.ratingSum / target.ratingCount) * 100) / 100;
        await User.updateOne({ _id: target._id }, { $set: { ratingAvg: avg } });
      }
    }

    this.realtime.notify(String(ride.rider), String(ride.driver ?? ""));
    return serializeRideForRole(
      await ride.populate(participants),
      account.role,
    );
  }

  async transitionRideStatus(
    user: Account,
    rideId: string,
    input: RideStatusUpdateInput,
  ) {
    const { status, otp, reason } = input;
    const isDriver = user.role === "driver";
    const filter: Record<string, unknown> = { _id: rideId };
    const values: Record<string, unknown> = { status };

    if (status === "accepted" || status === "rejected") {
      if (!isDriver || !user.online) {
        throw new HttpError(403, "Go online as an approved driver to respond");
      }
      Object.assign(filter, {
        status: "requested",
        vehicleType: user.vehicleType ?? "car",
        rejectedBy: { $ne: user._id },
      });
      if (status === "rejected") {
        const ride = await Ride.findOneAndUpdate(
          filter,
          { $addToSet: { rejectedBy: user._id } },
          { returnDocument: "after" },
        ).select("-rejectedBy -pickupOtp");
        if (!ride) throw new HttpError(409, "Request already handled");
        this.realtime.notify(String(user._id));
        return ride.populate(openOfferParticipants);
      }
      Object.assign(values, { driver: user._id, driverActive: true });
    } else if (status === "cancelled") {
      Object.assign(
        filter,
        isDriver
          ? { driver: user._id, status: "accepted" }
          : { rider: user._id, status: { $in: ["requested", "accepted"] } },
      );
      Object.assign(values, {
        riderActive: false,
        driverActive: false,
        cancelledBy: isDriver ? "driver" : "rider",
        ...(reason ? { cancelReason: reason } : {}),
      });
    } else {
      if (!isDriver) throw new HttpError(403, "Assigned driver required");

      if (status === "picked_up") {
        if (!otp) {
          throw new HttpError(400, "Enter the rider's 4-digit pickup OTP");
        }
        const check = await Ride.findOne({
          _id: rideId,
          driver: user._id,
          status: "accepted",
        }).select("pickupOtp +otpAttempts");

        if (!check) {
          throw new HttpError(
            409,
            "Ride is no longer available for this action",
          );
        }
        const attempts = check.otpAttempts ?? 0;
        if (attempts >= MAX_OTP_ATTEMPTS) {
          throw new HttpError(
            429,
            "Too many incorrect OTP attempts. Ask the rider to rebook or contact support.",
          );
        }
        if (
          check.pickupOtp &&
          !verifyPickupOtpConstantTime(check.pickupOtp, otp)
        ) {
          await Ride.updateOne(
            { _id: rideId },
            { $inc: { otpAttempts: 1 } },
          );
          throw new HttpError(400, "Invalid pickup OTP");
        }
      }

      Object.assign(filter, {
        driver: user._id,
        status: previousRideStateForProgress(status),
      });
      if (status === "completed") {
        Object.assign(values, {
          riderActive: false,
          driverActive: false,
          paymentStatus: "paid",
        });
      }
    }

    const ride = await Ride.findOneAndUpdate(
      filter,
      { $set: values, $push: { history: { status, at: new Date() } } },
      { returnDocument: "after" },
    ).select("-rejectedBy");

    if (!ride) {
      throw new HttpError(409, "Ride is no longer available for this action");
    }

    this.realtime.notify(
      "drivers",
      String(ride.rider),
      String(ride.driver ?? ""),
    );
    return serializeRideForRole(await ride.populate(participants), user.role);
  }

  async getDriverEarnings(driver: Account) {
    const series = await Ride.aggregate<{ date: string; amount: number }>([
      { $match: { driver: driver._id, status: "completed" } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $arrayElemAt: ["$history.at", -1] },
              timezone: "Asia/Dhaka",
            },
          },
          amount: { $sum: "$fare" },
        },
      },
      { $project: { _id: 0, date: "$_id", amount: 1 } },
      { $sort: { date: 1 } },
    ]);

    return summarizeEarningsSeries(series);
  }
}
