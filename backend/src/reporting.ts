import { Router } from "express";
import { z } from "zod";
import {
  active,
  authenticate,
  escapeSearch,
  HttpError,
  only,
  pageNumber,
  publicUser,
} from "./auth";
import { accountStates, Ride, User, userRoles } from "./models";
import { rid } from "./rides";

export function reportingRoutes(notify: (...members: string[]) => void) {
  const router = Router();
  router.get("/earnings", authenticate, active, only("driver"), async (req, res) => {
    const series = await Ride.aggregate<{ date: string; amount: number }>([
      { $match: { driver: req.account._id, status: "completed" } },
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
    const bd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" });
    const now = Date.now(),
      day = 86400000;
    const sumSince = (since: string) =>
      series
        .filter((row) => row.date >= since)
        .reduce((a, b) => a + b.amount, 0);
    res.json({
      daily: sumSince(bd.format(now)),
      weekly: sumSince(bd.format(now - 6 * day)),
      monthly: sumSince(bd.format(now - 29 * day)),
      total: sumSince(""),
      series,
    });
  });
  router.use("/admin", authenticate, active, only("admin"));
  router.get("/admin/users", async (req, res) => {
    const q = z
      .object({
        q: z.string().max(200).optional(),
        page: pageNumber,
        role: z.enum(userRoles).optional(),
        status: z.enum(accountStates).optional(),
      })
      .parse(req.query);
    const filter: Record<string, unknown> = {};
    if (q.q) {
      const pattern = new RegExp(escapeSearch(q.q), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (q.role) filter.role = q.role;
    if (q.status) filter.status = q.status;
    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * 10)
        .limit(10),
      User.countDocuments(filter),
    ]);
    res.json({
      items: users.map(publicUser),
      page: q.page,
      total,
      pages: Math.ceil(total / 10),
    });
  });
  router.patch("/admin/users/:id", async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["active", "suspended", "blocked"]) })
      .parse(req.body);
    const user = await User.findById(rid.parse(req.params.id));
    if (!user) throw new HttpError(404, "Account not found");
    if (
      user.role === "admin" ||
      (status === "suspended" && user.role !== "driver")
    )
      throw new HttpError(403, "Status unavailable for this role");
    if (
      status !== "active" &&
      (await Ride.exists({
        riderActive: true,
        $or: [{ driver: user._id }, { rider: user._id }],
      }))
    )
      throw new HttpError(
        409,
        "Finish the active ride before changing account status",
      );
    user.status = status;
    if (status !== "active") user.online = false;
    await user.save();
    notify(String(user._id));
    res.json(publicUser(user));
  });
  router.get("/admin/analytics", async (req, res) => {
    const [rideCount, activeDrivers, series] = await Promise.all([
      Ride.countDocuments(),
      User.countDocuments({ role: "driver", online: true, status: "active" }),
      Ride.aggregate<{ date: string; rides: number; revenue: number }>([
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Dhaka",
              },
            },
            rides: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$fare", 0] },
            },
          },
        },
        { $project: { _id: 0, date: "$_id", rides: 1, revenue: 1 } },
        { $sort: { date: 1 } },
      ]),
    ]);
    res.json({
      rideCount,
      activeDrivers,
      revenue: series.reduce((sum, row) => sum + row.revenue, 0),
      series,
    });
  });
  return router;
}
