import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { resolveToken } from "./auth";
import { createApp } from "./app";
import { loadEnv, parseOrigins } from "./env";
import { logger } from "./logger";
import { Ride, User } from "./models";

async function main() {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI!, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Ride.init()]);

  const origin = parseOrigins(env.FRONTEND_ORIGIN);
  let io: Server | undefined;
  const notify = (...rooms: string[]) => {
    io?.to([...rooms.filter(Boolean), "admins"]).emit("rides:changed");
  };

  const app = createApp({
    notify,
    frontendOrigin: env.FRONTEND_ORIGIN,
    trustProxy: env.TRUST_PROXY,
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: env.RATE_LIMIT_MAX,
    authRateLimitMax: env.AUTH_RATE_LIMIT_MAX,
  });

  const server = http.createServer(app);
  io = new Server(server, { cors: { origin } });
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

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Rido API listening");
  });

  const close = (signal: string) => {
    logger.info({ signal }, "Shutting down Rido API");
    io?.close();
    server.close();
    void mongoose.disconnect();
  };
  process.once("SIGINT", () => close("SIGINT"));
  process.once("SIGTERM", () => close("SIGTERM"));
}

main().catch((error: Error) => {
  logger.fatal(
    { err: error },
    "Backend startup failed. Check environment configuration and database connectivity.",
  );
  process.exitCode = 1;
  void mongoose.disconnect();
});
