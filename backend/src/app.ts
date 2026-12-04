import express, { type RequestHandler } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { parseOrigins } from "./core/config/env";
import { errorHandler, notFoundHandler } from "./core/errors/errorHandler";
import { createHttpLogger } from "./core/logger/logger";
import { createApiRateLimiter } from "./core/middleware/rateLimit";
import { noopRealtime, type RealtimeNotifier } from "./core/realtime/socket";
import { openApiSpec } from "./docs/openapi";
import { createAdminRoutes } from "./modules/admin/admin.routes";
import { createAuthRoutes } from "./modules/auth/auth.routes";
import { createRidesRoutes } from "./modules/rides/rides.routes";
import { createUsersRoutes } from "./modules/users/users.routes";

export interface AppOptions {
  realtime?: RealtimeNotifier;
  notify?: (...rooms: string[]) => void;
  frontendOrigin?: string;
  trustProxy?: string;
  enableRateLimit?: boolean;
  rateLimitWindowMs?: number;
  rateLimitMax?: number;
  authRateLimitMax?: number;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const realtime: RealtimeNotifier = options.realtime ?? {
    ...noopRealtime,
    ...(options.notify ? { notify: options.notify } : {}),
  };

  const origin = parseOrigins(
    options.frontendOrigin ??
      process.env.FRONTEND_ORIGIN ??
      "http://localhost:3000",
  );
  const trustProxy = options.trustProxy ?? process.env.TRUST_PROXY;
  if (trustProxy === "true" || trustProxy === "1") {
    app.set("trust proxy", 1);
  }

  app.use(createHttpLogger());
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
    cors({ origin }),
    express.json({ limit: "32kb" }),
  );

  const enableRateLimit =
    options.enableRateLimit ?? process.env.NODE_ENV !== "test";
  const rateLimitWindowMs =
    options.rateLimitWindowMs ??
    Number(process.env.RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000);
  const rateLimitMax =
    options.rateLimitMax ?? Number(process.env.RATE_LIMIT_MAX ?? 200);
  const authRateLimitMax =
    options.authRateLimitMax ?? Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20);

  if (enableRateLimit) {
    app.use("/api", createApiRateLimiter(rateLimitWindowMs, rateLimitMax));
  }

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/ready", async (_req, res) => {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      res.status(503).json({ status: "not_ready", db: "disconnected" });
      return;
    }
    try {
      await mongoose.connection.db.admin().ping();
      res.json({ status: "ready", db: "connected" });
    } catch {
      res.status(503).json({ status: "not_ready", db: "unreachable" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const relaxDocsCsp: RequestHandler = (_req, res, next) => {
      res.removeHeader("Content-Security-Policy");
      next();
    };
    app.get("/api/openapi.json", (_req, res) => {
      res.json(openApiSpec);
    });
    app.use("/api/docs", relaxDocsCsp, swaggerUi.serve, swaggerUi.setup(openApiSpec));
  }

  app.use(
    "/api",
    createAuthRoutes({
      realtime,
      enableRateLimit,
      rateLimitWindowMs,
      authRateLimitMax,
    }),
  );
  app.use(
    "/api",
    createUsersRoutes({
      realtime,
      enableRateLimit,
      rateLimitWindowMs,
      authRateLimitMax,
    }),
  );
  app.use("/api", createRidesRoutes(realtime));
  app.use("/api", createAdminRoutes(realtime));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
