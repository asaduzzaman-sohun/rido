import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User, type Account, type UserRole } from "../../db/models";
import { HttpError } from "../errors/httpError";

declare global {
  namespace Express {
    interface Request {
      account: Account;
    }
  }
}

function jwtSecret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }
  return value;
}

export function signSessionToken(user: Pick<Account, "_id" | "sessionVersion">): string {
  return jwt.sign({ v: user.sessionVersion ?? 0 }, jwtSecret(), {
    subject: String(user._id),
    expiresIn: "7d",
    algorithm: "HS256",
  });
}

export async function resolveToken(token: string): Promise<Account> {
  let claims;
  try {
    claims = jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Please sign in again");
  }
  if (typeof claims === "string" || !claims.sub) {
    throw new HttpError(401, "Invalid session");
  }
  const user = await User.findById(claims.sub).select("+sessionVersion");
  if (!user || user.sessionVersion !== claims.v) {
    throw new HttpError(401, "Please sign in again");
  }
  return user;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  req.account = await resolveToken(
    (req.headers.authorization ?? "").replace(/^Bearer /i, ""),
  );
  next();
}

export function requireActive(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (req.account.status !== "active") {
    throw new HttpError(403, "Account is " + req.account.status);
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!roles.includes(req.account.role)) {
      throw new HttpError(403, "Permission denied");
    }
    next();
  };
}
