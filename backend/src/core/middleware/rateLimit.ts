import { rateLimit } from "express-rate-limit";

export function createApiRateLimiter(windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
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
  });
}

export function createAuthRateLimiter(windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: "RATE_LIMITED",
      message: "Too many attempts. Try again later.",
    },
  });
}

export function createPasswordRateLimiter(windowMs: number, authLimit: number) {
  return rateLimit({
    windowMs,
    limit: Math.max(5, Math.floor(authLimit / 2)),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: "RATE_LIMITED",
      message: "Too many password change attempts. Try again later.",
    },
  });
}
