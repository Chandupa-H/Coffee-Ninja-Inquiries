import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import type { SafeUser, UserRole } from "./domain/inquiry.js";
import { AppError } from "./errors.js";

export const SESSION_COOKIE_NAME = "cn_session";

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function signSessionToken(user: SafeUser, secret: string): string {
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  return jwt.sign(payload, secret, { expiresIn: "12h" });
}

export function createAuthMiddleware(jwtSecret: string) {
  return function requireAuth(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void {
    try {
      const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as
        | string
        | undefined;
      const authHeader = req.headers.authorization;
      const bearerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : undefined;
      const token = cookieToken || bearerToken;

      if (!token) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "You must sign in to access this resource."
        );
      }

      let payload: JwtPayload;
      try {
        payload = jwt.verify(token, jwtSecret) as JwtPayload;
      } catch {
        throw new AppError(
          401,
          "INVALID_SESSION",
          "Your session has expired or is invalid. Please sign in again."
        );
      }

      if (!payload.sub || !payload.email || !payload.role) {
        throw new AppError(
          401,
          "INVALID_SESSION",
          "Your session is invalid. Please sign in again."
        );
      }

      req.user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
