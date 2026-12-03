import crypto from "node:crypto";
import pino from "pino";
import pinoHttp from "pino-http";

const redactPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.body.password",
  "req.body.currentPassword",
  "req.body.newPassword",
  "res.headers['set-cookie']",
];

export const logger = pino({
  level:
    process.env.NODE_ENV === "test"
      ? "silent"
      : (process.env.LOG_LEVEL ?? "info"),
  redact: { paths: redactPaths, censor: "[REDACTED]" },
  base: { service: "rido-api" },
});

export function createHttpLogger() {
  return pinoHttp({
    logger,
    genReqId(req, res) {
      const existing = req.headers["x-request-id"];
      const id =
        typeof existing === "string" && existing.trim().length > 0
          ? existing.trim().slice(0, 128)
          : crypto.randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    autoLogging: {
      ignore: (req) => req.url === "/api/health" || req.url === "/api/ready",
    },
  });
}
