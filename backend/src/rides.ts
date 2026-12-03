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
import { Account, Ride, User, rideStates, participants } from "./models";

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
function quote(data: z.infer<typeof trip>) {
  // A flat city fare applies to address-only bookings. GPS quotes use a distance allowance.
  if (!data.pickupCoords || !data.destinationCoords) return 150;
  const [lon1, lat1] = data.pickupCoords.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = data.destinationCoords.map((v) => (v * Math.PI) / 180);
  const a =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return Math.round(
    65 + 18 * 1.25 * 12742 * Math.asin(Math.sqrt(Math.min(1, a))),
  );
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
export function rideRoutes(notify: (...members: string[]) => void) {
  const router = Router();
  router.use(authenticate, active);
  router.post("/estimate", only("rider"), (req, res) => {
    res.json({ fare: quote(trip.parse(req.body)) });
  });
  router.post("/", only("rider"), async (req, res) => {
    const data = trip.parse(req.body);
    const ride = await Ride.create({
      ...data,
      rider: req.account._id,
      fare: quote(data),
      status: "requested",
      riderActive: true,
      driverActive: false,
      history: [{ status: "requested", at: new Date() }],
    });
    notify("drivers", String(req.account._id));
    res.status(201).json(await ride.populate(participants));
  });
  router.get("/incoming", only("driver"), async (req, res) => {
    if (
      !req.account.online ||
      (await Ride.exists({ driver: req.account._id, driverActive: true }))
    ) {
      res.json([]);
      return;
    }
    res.json(
      await Ride.find({
        status: "requested",
        rejectedBy: { $ne: req.account._id },
      })
        .select("-rejectedBy")
        .sort({ createdAt: 1 })
        .limit(100)
        .populate(participants),
    );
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
      .parse(req.body);
    const ride = await Ride.findOneAndUpdate(
      {
        _id: id.parse(req.params.id),
        driver: req.account._id,
        driverActive: true,
      },
      { $set: { driverLocation: point } },
      { new: true },
    ).select("-rejectedBy");
    if (!ride) throw new HttpError(409, "No matching active ride");
    notify(String(ride.rider), String(req.account._id));
    res.json(await ride.populate(participants));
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
          { new: true },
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
      { new: true },
    ).select("-rejectedBy");
    if (!ride)
      throw new HttpError(409, "Ride is no longer available for this action");
    notify("drivers", String(ride.rider), String(ride.driver ?? ""));
    res.json(await ride.populate(participants));
  });
  return router;
}
