import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  HttpError,
  active,
  authenticate,
  only,
  shortText,
  pageNumber,
  escapeSearch,
} from "./auth";
import {
  Account,
  Ride,
  User,
  rideStates,
  participants,
  vehicleTypes,
  type VehicleType,
} from "./models";

const coordinates = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
const trip = z
  .object({
    pickup: shortText,
    destination: shortText,
    pickupCoords: coordinates.optional(),
    destinationCoords: coordinates.optional(),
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

const VEHICLE_RATES: Record<
  VehicleType,
  { base: number; perKm: number; flat: number; speedKmh: number }
> = {
  bike: { base: 30, perKm: 12, flat: 80, speedKmh: 28 },
  cng: { base: 45, perKm: 14, flat: 110, speedKmh: 22 },
  car: { base: 65, perKm: 18, flat: 150, speedKmh: 20 },
  premier: { base: 110, perKm: 26, flat: 240, speedKmh: 20 },
};

const PROMOS: Record<
  string,
  { kind: "percent" | "flat"; value: number; maxDiscount?: number; minFare?: number }
> = {
  DHAKA20: { kind: "percent", value: 20, maxDiscount: 80 },
  RIDO50: { kind: "flat", value: 50, minFare: 120 },
  WELCOME: { kind: "percent", value: 15, maxDiscount: 60 },
};

export function haversineKm(a: [number, number], b: [number, number]): number {
  const [lon1, lat1] = a.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = b.map((v) => (v * Math.PI) / 180);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function estimateEtaMinutes(distanceKm: number, speedKmh = 25): number {
  return Math.max(2, Math.round((distanceKm / speedKmh) * 60));
}

function quoteDetails(data: z.infer<typeof trip>) {
  const rate = VEHICLE_RATES[data.vehicleType];
  let distanceKm: number | undefined;
  let etaMinutes: number | undefined;
  let baseFare = rate.flat;

  if (data.pickupCoords && data.destinationCoords) {
    const raw = haversineKm(data.pickupCoords, data.destinationCoords);
    distanceKm = Math.round(raw * 1.25 * 100) / 100;
    etaMinutes = estimateEtaMinutes(distanceKm, rate.speedKmh);
    baseFare = Math.round(rate.base + rate.perKm * 1.25 * raw);
  }

  let discount = 0;
  let appliedPromo: string | undefined;
  const normalizedPromo = data.promoCode?.trim().toUpperCase();
  if (normalizedPromo) {
    const promo = PROMOS[normalizedPromo];
    if (!promo) {
      throw new HttpError(400, "Invalid promo code. Try DHAKA20, RIDO50, or WELCOME.");
    }
    if (promo.minFare && baseFare < promo.minFare) {
      throw new HttpError(
        400,
        `Promo ${normalizedPromo} requires a minimum fare of BDT ${promo.minFare}`,
      );
    }
    discount =
      promo.kind === "percent"
        ? Math.min(
            Math.round((baseFare * promo.value) / 100),
            promo.maxDiscount ?? baseFare,
          )
        : Math.min(promo.value, baseFare);
    appliedPromo = normalizedPromo;
  }

  return {
    fare: Math.max(30, baseFare - discount),
    baseFare,
    discount,
    promoCode: appliedPromo,
    vehicleType: data.vehicleType,
    distanceKm,
    etaMinutes,
  };
}

function scope(user: Account) {
  if (user.role === "rider") return { rider: user._id };
  if (user.role === "driver") return { driver: user._id };
  return {};
}

const id = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid record ID");
export const rid = id;
const date = z
  .string()
  .refine((v) => Number.isFinite(Date.parse(v)), "Invalid date");

async function findNearbyAvailableDrivers(
  coords: [number, number],
  radiusKm: number,
  limit = 20,
) {
  const busyDriverIds = await Ride.distinct("driver", {
    driverActive: true,
    driver: { $ne: null },
  });
  const drivers = await User.aggregate<{
    _id: unknown;
    name: string;
    vehicle: string;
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
          _id: { $nin: busyDriverIds },
        },
      },
    },
    { $limit: limit },
    {
      $project: {
        name: 1,
        vehicle: 1,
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
      ratingAvg: d.ratingAvg ?? 0,
      ratingCount: d.ratingCount ?? 0,
      distanceKm,
      etaMinutes: estimateEtaMinutes(distanceKm),
      location: c && c.length === 2 ? { lng: c[0], lat: c[1] } : undefined,
    };
  });
}

export function rideRoutes(notify: (...members: string[]) => void) {
  const router = Router();
  router.use(authenticate, active);

  router.post("/estimate", only("rider"), (req, res) => {
    res.json(quoteDetails(trip.parse(req.body)));
  });

  router.get("/nearby-drivers", only("rider", "admin"), async (req, res) => {
    const q = z
      .object({
        lng: z.coerce.number().min(-180).max(180),
        lat: z.coerce.number().min(-90).max(90),
        radiusKm: z.coerce.number().min(0.5).max(50).default(10),
      })
      .parse(req.query);
    const drivers = await findNearbyAvailableDrivers(
      [q.lng, q.lat],
      q.radiusKm,
    );
    res.json({ count: drivers.length, radiusKm: q.radiusKm, drivers });
  });

  router.post("/", only("rider"), async (req, res) => {
    const data = trip.parse(req.body);
    const pricing = quoteDetails(data);
    const pickupOtp = String(crypto.randomInt(1000, 10000));
    const ride = await Ride.create({
      ...data,
      ...(data.pickupCoords
        ? {
            pickupPoint: { type: "Point", coordinates: data.pickupCoords },
          }
        : {}),
      rider: req.account._id,
      vehicleType: pricing.vehicleType,
      promoCode: pricing.promoCode,
      discount: pricing.discount,
      fare: pricing.fare,
      pickupOtp,
      status: "requested",
      riderActive: true,
      driverActive: false,
      history: [{ status: "requested", at: new Date() }],
    });
    if (data.pickupCoords) {
      const nearby = await findNearbyAvailableDrivers(data.pickupCoords, 10);
      notify(
        ...nearby.map((d) => d._id),
        "drivers",
        String(req.account._id),
      );
    } else {
      notify("drivers", String(req.account._id));
    }
    res.status(201).json(await ride.populate(participants));
  });

  router.get("/incoming", only("driver"), async (req, res) => {
    const { radiusKm } = z
      .object({
        radiusKm: z.coerce.number().min(0.5).max(50).default(15),
      })
      .parse(req.query);
    if (
      !req.account.online ||
      (await Ride.exists({ driver: req.account._id, driverActive: true }))
    ) {
      res.json([]);
      return;
    }

    const rides = await Ride.find({
      status: "requested",
      rejectedBy: { $ne: req.account._id },
    })
      .select("-rejectedBy")
      .sort({ createdAt: 1 })
      .limit(100)
      .populate(participants);

    const driverCoords = req.account.location?.coordinates;
    if (!driverCoords || driverCoords.length !== 2) {
      res.json(rides);
      return;
    }

    const origin: [number, number] = [driverCoords[0], driverCoords[1]];
    const enriched = rides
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

    res.json(enriched);
  });

  router.get("/active", only("rider", "driver"), async (req, res) => {
    res.json(
      await Ride.findOne({ ...scope(req.account), riderActive: true })
        .select("-rejectedBy")
        .populate(participants),
    );
  });

  router.get("/", async (req, res) => {
    const q = z
      .object({
        page: pageNumber,
        status: z.enum(rideStates).optional(),
        search: z.string().max(200).optional(),
        from: date.optional(),
        to: date.optional(),
        minFare: z.coerce.number().nonnegative().optional(),
        maxFare: z.coerce.number().nonnegative().optional(),
        driver: id.optional(),
        rider: id.optional(),
      })
      .parse(req.query);
    const filter: Record<string, unknown> = { ...scope(req.account) };
    if (q.status) filter.status = q.status;
    if (q.search) {
      const re = new RegExp(escapeSearch(q.search), "i");
      filter.$or = [{ pickup: re }, { destination: re }];
    }
    if (q.from || q.to)
      filter.createdAt = {
        ...(q.from && { $gte: new Date(q.from) }),
        ...(q.to && {
          $lte: new Date(q.to.length === 10 ? q.to + "T23:59:59.999Z" : q.to),
        }),
      };
    if (q.minFare !== undefined || q.maxFare !== undefined)
      filter.fare = {
        ...(q.minFare !== undefined && { $gte: q.minFare }),
        ...(q.maxFare !== undefined && { $lte: q.maxFare }),
      };
    if (req.account.role === "admin") {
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
    res.json({ items, total, page: q.page, pages: Math.ceil(total / 10) });
  });

  router.get("/:id", async (req, res) => {
    const ride = await Ride.findOne({
      _id: id.parse(req.params.id),
      ...scope(req.account),
    })
      .select("-rejectedBy")
      .populate(participants);
    if (!ride) throw new HttpError(404, "Ride not found");
    res.json(ride);
  });

  router.patch("/:id/location", only("driver"), async (req, res) => {
    const point = z
      .object({
        lng: z.number().min(-180).max(180),
        lat: z.number().min(-90).max(90),
      })
      .strict()
      .parse(req.body);
    const ride = await Ride.findOneAndUpdate(
      {
        _id: id.parse(req.params.id),
        driver: req.account._id,
        driverActive: true,
      },
      { $set: { driverLocation: point } },
      { returnDocument: "after" },
    ).select("-rejectedBy");
    if (!ride) throw new HttpError(409, "No matching active ride");
    await User.updateOne(
      { _id: req.account._id },
      {
        $set: {
          location: { type: "Point", coordinates: [point.lng, point.lat] },
          locationUpdatedAt: new Date(),
        },
      },
    );
    notify(String(ride.rider), String(req.account._id));
    res.json(await ride.populate(participants));
  });

  router.post("/:id/rating", only("rider", "driver"), async (req, res) => {
    const rideId = id.parse(req.params.id);
    const { score, comment } = z
      .object({
        score: z.number().int().min(1).max(5),
        comment: z.string().trim().max(500).default(""),
      })
      .strict()
      .parse(req.body);

    const isRider = req.account.role === "rider";
    const field = isRider ? "ratings.riderToDriver" : "ratings.driverToRider";
    const ownership = isRider
      ? { rider: req.account._id, driver: { $ne: null } }
      : { driver: req.account._id };

    const ride = await Ride.findOneAndUpdate(
      {
        _id: rideId,
        ...ownership,
        status: "completed",
        [`${field}.score`]: { $exists: false },
      },
      {
        $set: {
          [field]: { score, comment, at: new Date() },
        },
      },
      { returnDocument: "after" },
    ).select("-rejectedBy");

    if (!ride) {
      const existing = await Ride.findOne({ _id: rideId, ...ownership }).select(
        "status ratings",
      );
      if (!existing) throw new HttpError(404, "Ride not found");
      if (existing.status !== "completed")
        throw new HttpError(409, "Only completed rides can be rated");
      throw new HttpError(409, "You have already rated this ride");
    }

    const targetId = isRider ? ride.driver : ride.rider;
    if (targetId) {
      const target = await User.findByIdAndUpdate(
        targetId,
        { $inc: { ratingSum: score, ratingCount: 1 } },
        { returnDocument: "after" },
      ).select("+ratingSum");
      if (target && target.ratingCount > 0) {
        const avg =
          Math.round((target.ratingSum / target.ratingCount) * 100) / 100;
        await User.updateOne({ _id: target._id }, { $set: { ratingAvg: avg } });
      }
    }

    notify(String(ride.rider), String(ride.driver ?? ""));
    res.status(201).json(await ride.populate(participants));
  });

  router.patch("/:id/status", only("rider", "driver"), async (req, res) => {
    const rideId = id.parse(req.params.id);
    const { status } = z
      .object({
        status: z.enum([
          "accepted",
          "picked_up",
          "in_transit",
          "completed",
          "cancelled",
          "rejected",
        ]),
      })
      .strict()
      .parse(req.body);
    const user = req.account,
      driver = user.role === "driver";
    const filter: Record<string, unknown> = { _id: rideId };
    const values: Record<string, unknown> = { status };
    if (status === "accepted" || status === "rejected") {
      if (!driver || !user.online)
        throw new HttpError(403, "Go online as an approved driver to respond");
      Object.assign(filter, {
        status: "requested",
        rejectedBy: { $ne: user._id },
      });
      if (status === "rejected") {
        const ride = await Ride.findOneAndUpdate(
          filter,
          { $addToSet: { rejectedBy: user._id } },
          { returnDocument: "after" },
        ).select("-rejectedBy");
        if (!ride) throw new HttpError(409, "Request already handled");
        notify(String(user._id));
        res.json(await ride.populate(participants));
        return;
      }
      Object.assign(values, { driver: user._id, driverActive: true });
    } else if (status === "cancelled") {
      Object.assign(
        filter,
        driver
          ? { driver: user._id, status: "accepted" }
          : { rider: user._id, status: "requested" },
      );
      Object.assign(values, { riderActive: false, driverActive: false });
    } else {
      if (!driver) throw new HttpError(403, "Assigned driver required");
      Object.assign(filter, {
        driver: user._id,
        status: {
          picked_up: "accepted",
          in_transit: "picked_up",
          completed: "in_transit",
        }[status],
      });
      if (status === "completed")
        Object.assign(values, { riderActive: false, driverActive: false });
    }
    const ride = await Ride.findOneAndUpdate(
      filter,
      { $set: values, $push: { history: { status, at: new Date() } } },
      { returnDocument: "after" },
    ).select("-rejectedBy");
    if (!ride)
      throw new HttpError(409, "Ride is no longer available for this action");
    notify("drivers", String(ride.rider), String(ride.driver ?? ""));
    res.json(await ride.populate(participants));
  });
  return router;
}
