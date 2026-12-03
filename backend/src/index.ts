import "dotenv/config";
import http from "node:http";
import express, { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import { Server } from "socket.io";
import { ZodError } from "zod";
import { HttpError, resolveToken, secret } from "./auth";
import { accounts } from "./accounts";
import { Ride, User } from "./models";
import { reportingRoutes } from "./reporting";
import { rideRoutes } from "./rides";

async function main() {
  secret();
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Ride.init()]);
  const app = express();
  const origin = (process.env.FRONTEND_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((s) => s.trim());
  app.use(helmet(), cors({ origin }), express.json({ limit: "32kb" }));
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin } });
  io.use(async (socket, next) => {
    try {
      const user = await resolveToken(
        String(socket.handshake.auth.token ?? ""),
      );
      socket.data.user = user;
      next();
    } catch {
      next(new Error("Sign in to continue"));
    }
  });
  io.on("connection", (socket) => {
    const user = socket.data.user;
    socket.join(String(user._id));
    if (user.role === "driver" && user.status === "active")
      socket.join("drivers");
    if (user.role === "admin") socket.join("admins");
  });
  const notify = (...rooms: string[]) => {
    io.to([...rooms.filter(Boolean), "admins"]).emit("rides:changed");
  };
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api", accounts);
  app.use("/api/rides", rideRoutes(notify));
  app.use("/api", reportingRoutes(notify));
  app.use((_req, res) => {
    res.status(404).json({ message: "Endpoint not found" });
  });
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res
        .status(400)
        .json({
          message: error.issues
            .map((i) =>
              [i.path.join("."), i.message].filter(Boolean).join(" — "),
            )
            .join(". "),
        });
      return;
    }
    if (error instanceof HttpError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    if (error.code === 11000) {
      res
        .status(409)
        .json({
          message: error.keyPattern?.email
            ? "Email already registered"
            : "An active ride already exists",
        });
      return;
    }
    if (error.status === 400 || error.status === 413) {
      res.status(error.status).json({ message: "Invalid request body" });
      return;
    }
    res.status(500).json({ message: "Request could not be completed" });
  };
  app.use(errorHandler);
  const port = Number(process.env.PORT ?? 5000);
  server.listen(port, () => console.log("Rido API listening on port " + port));
  const close = () => {
    io.close();
    server.close();
    void mongoose.disconnect();
  };
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}
main().catch((error: Error) => {
  console.error(
    "Backend startup failed (" +
      error.name +
      "). Check environment configuration and database connectivity.",
  );
  process.exitCode = 1;
  void mongoose.disconnect();
});
