import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app";
import { loadEnv, parseOrigins } from "./core/config/env";
import { logger } from "./core/logger/logger";
import {
  createRealtimeServer,
  noopRealtime,
  type RealtimeNotifier,
} from "./core/realtime/socket";
import { AuditLog, Ride, User } from "./db/models";

async function main() {
  const env = loadEnv();
  const origins = parseOrigins(env.FRONTEND_ORIGIN);

  await mongoose.connect(env.MONGODB_URI!, {
    serverSelectionTimeoutMS: 10000,
  });
  await Promise.all([User.init(), Ride.init(), AuditLog.init()]);

  let liveRealtime: RealtimeNotifier = noopRealtime;
  const realtimeProxy: RealtimeNotifier = {
    notify: (...rooms) => liveRealtime.notify(...rooms),
    disconnectUser: (userId) => liveRealtime.disconnectUser(userId),
    close: () => liveRealtime.close(),
  };

  const app = createApp({
    realtime: realtimeProxy,
    frontendOrigin: env.FRONTEND_ORIGIN,
    trustProxy: env.TRUST_PROXY,
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: env.RATE_LIMIT_MAX,
    authRateLimitMax: env.AUTH_RATE_LIMIT_MAX,
  });

  const server = http.createServer(app);
  liveRealtime = createRealtimeServer(server, origins);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Rido API listening");
  });

  const close = (signal: string) => {
    logger.info({ signal }, "Shutting down Rido API");
    liveRealtime.close();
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
