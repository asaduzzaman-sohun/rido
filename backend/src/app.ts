import express, { ErrorRequestHandler, Request } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { ZodError } from "zod";
import { HttpError } from "./auth";
import { createAccountsRouter } from "./accounts";
import { parseOrigins } from "./env";
import { createHttpLogger, logger } from "./logger";
import { openApiSpec } from "./openapi";
import { reportingRoutes } from "./reporting";
import { rideRoutes } from "./rides";

export interface AppOptions {
  notify?: (...rooms: string[]) => void;
  frontendOrigin?: string;
  trustProxy?: string;
  enableRateLimit?: boolean;
  rateLimitWindowMs?: number;
  rateLimitMax?: number;
  authRateLimitMax?: number;
}

function statusToCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 413:
      return "PAYLOAD_TOO_LARGE";
    case 429:
      return "RATE_LIMITED";
    default:
      return status >= 500 ? "INTERNAL_ERROR" : "ERROR";
  }
}

function requestIdOf(req: Request): string | undefined {
  const id = (req as Request & { id?: unknown }).id;
  return typeof id === "string" || typeof id === "number"
    ? String(id)
    : undefined;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const notify = options.notify ?? (() => {});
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
      contentSecurityPolicy: false,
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
    app.use(
      "/api",
      rateLimit({
        windowMs: rateLimitWindowMs,
        limit: rateLimitMax,
        standardHeaders: true,
        legacyHeaders: false,
        skip: (req) =>
          req.path === "/health" ||
          req.path === "/ready" ||
          req.path === "/openapi.json" ||
          req.path.startsWith("/docs"),
        message: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please slow down.",
        },
      }),
    );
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

  app.get("/api/openapi.json", (_req, res) => {
    res.json(openApiSpec);
  });
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(
    "/api",
    createAccountsRouter({
      enableRateLimit,
      rateLimitWindowMs,
      authRateLimitMax,
    }),
  );
  app.use("/api/rides", rideRoutes(notify));
  app.use("/api", reportingRoutes(notify));

  app.use((req, res) => {
    res.status(404).json({
      code: "NOT_FOUND",
      message: "Endpoint not found",
      requestId: requestIdOf(req),
    });
  });

  const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
    const requestId = requestIdOf(req);
    if (error instanceof ZodError) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: error.issues
          .map((i) =>
            [i.path.join("."), i.message].filter(Boolean).join(" — "),
          )
          .join(". "),
        requestId,
      });
      return;
    }
    if (error instanceof HttpError) {
      res.status(error.status).json({
        code: statusToCode(error.status),
        message: error.message,
        requestId,
      });
      return;
    }
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const keyPattern = (error as { keyPattern?: Record<string, unknown> })
        .keyPattern;
      res.status(409).json({
        code: "CONFLICT",
        message: keyPattern?.email
          ? "Email already registered"
          : "An active ride already exists",
        requestId,
      });
      return;
    }
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      (error.status === 400 || error.status === 413)
    ) {
      res.status(error.status as number).json({
        code: statusToCode(error.status as number),
        message: "Invalid request body",
        requestId,
      });
      return;
    }
    logger.error({ err: error, requestId }, "Unhandled request error");
    res.status(500).json({
      code: "INTERNAL_ERROR",
      message: "Request could not be completed",
      requestId,
    });
  };
  app.use(errorHandler);

  return app;
}
