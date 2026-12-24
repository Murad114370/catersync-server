import type { RequestHandler } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { db } from "../config/db.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

export type Role = "customer" | "manager" | "admin";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; role: Role };
    }
  }
}

const jwks = createRemoteJWKSet(new URL(`${env.clientUrl}/api/auth/jwks`));

export const verifyAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw new ApiError(401, "Login required");

  let userId: string;
  try {
    const { payload } = await jwtVerify(header.slice(7), jwks, {
      issuer: env.clientUrl,
      audience: env.clientUrl,
    });
    userId = String(payload.sub);
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }

  // Read role from the database so role changes and deactivation apply at once
  const user = await db.collection("user").findOne({ _id: new ObjectId(userId) });
  if (!user) throw new ApiError(401, "User not found");
  if (user.isActive === false) throw new ApiError(403, "Account is deactivated");

  req.user = { id: userId, email: user.email, role: user.role ?? "customer" };
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ApiError(403, "You do not have permission");
    }
    next();
  };