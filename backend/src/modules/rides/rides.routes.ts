import { Router } from "express";
import {
  authenticate,
  requireActive,
  requireRole,
} from "../../core/middleware/auth.middleware";
import { noopRealtime, type RealtimeNotifier } from "../../core/realtime/socket";
import { objectIdSchema } from "../../core/validation/common.schema";
import {
  driverRideLocationSchema,
  incomingOffersQuerySchema,
  nearbyDriversQuerySchema,
  rideListQuerySchema,
  rideRatingSchema,
  rideStatusUpdateSchema,
  tripRequestSchema,
} from "./rides.schema";
import { RidesService } from "./rides.service";

export function createRidesRoutes(realtime: RealtimeNotifier = noopRealtime) {
  const apiRouter = Router();
  const rides = Router();
  const service = new RidesService(realtime);

  rides.use(authenticate, requireActive);

  rides.post("/estimate", requireRole("rider"), (req, res) => {
    const input = tripRequestSchema.parse(req.body);
    res.json(service.estimateFare(input));
  });

  rides.get(
    "/nearby-drivers",
    requireRole("rider", "admin"),
    async (req, res) => {
      const q = nearbyDriversQuerySchema.parse(req.query);
      res.json(await service.listNearbyDrivers(req.account, q));
    },
  );

  rides.post("/", requireRole("rider"), async (req, res) => {
    const input = tripRequestSchema.parse(req.body);
    res.status(201).json(await service.createRide(req.account, input));
  });

  rides.get("/incoming", requireRole("driver"), async (req, res) => {
    const { radiusKm } = incomingOffersQuerySchema.parse(req.query);
    res.json(await service.listIncomingOffers(req.account, radiusKm));
  });

  rides.get("/active", requireRole("rider", "driver"), async (req, res) => {
    res.json(await service.getActiveRide(req.account));
  });

  rides.get("/", async (req, res) => {
    const q = rideListQuerySchema.parse(req.query);
    res.json(await service.listRides(req.account, q));
  });

  rides.get("/:id", async (req, res) => {
    const rideId = objectIdSchema.parse(req.params.id);
    res.json(await service.getRideById(req.account, rideId));
  });

  rides.patch("/:id/location", requireRole("driver"), async (req, res) => {
    const rideId = objectIdSchema.parse(req.params.id);
    const point = driverRideLocationSchema.parse(req.body);
    res.json(
      await service.updateActiveRideLocation(req.account, rideId, point),
    );
  });

  rides.post("/:id/pay", requireRole("rider"), async (req, res) => {
    const rideId = objectIdSchema.parse(req.params.id);
    res.json(await service.markCompletedRidePaid(req.account, rideId));
  });

  rides.post(
    "/:id/rating",
    requireRole("rider", "driver"),
    async (req, res) => {
      const rideId = objectIdSchema.parse(req.params.id);
      const input = rideRatingSchema.parse(req.body);
      res
        .status(201)
        .json(await service.submitRideRating(req.account, rideId, input));
    },
  );

  rides.patch(
    "/:id/status",
    requireRole("rider", "driver"),
    async (req, res) => {
      const rideId = objectIdSchema.parse(req.params.id);
      const input = rideStatusUpdateSchema.parse(req.body);
      res.json(await service.transitionRideStatus(req.account, rideId, input));
    },
  );

  apiRouter.use("/rides", rides);
  apiRouter.get(
    "/earnings",
    authenticate,
    requireActive,
    requireRole("driver"),
    async (req, res) => {
      res.json(await service.getDriverEarnings(req.account));
    },
  );

  return apiRouter;
}
