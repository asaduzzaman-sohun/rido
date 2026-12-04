import type { ErrorRequestHandler, Request, RequestHandler } from "express";
import { ZodError } from "zod";
import { logger } from "../logger/logger";
import { HttpError, statusToCode } from "./httpError";

export function requestIdOf(req: Request): string | undefined {
  const id = (req as Request & { id?: unknown }).id;
  return typeof id === "string" || typeof id === "number"
    ? String(id)
    : undefined;
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    code: "NOT_FOUND",
    message: "Endpoint not found",
    requestId: requestIdOf(req),
  });
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const requestId = requestIdOf(req);

  if (error instanceof ZodError) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: error.issues
        .map((i) => [i.path.join("."), i.message].filter(Boolean).join(" — "))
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

  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === 11000
  ) {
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
