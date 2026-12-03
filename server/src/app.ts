import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import {
  createAuthMiddleware,
  SESSION_COOKIE_NAME,
  signSessionToken,
  type AuthenticatedRequest,
} from "./auth.js";
import {
  ALLOWED_TRANSITIONS,
  canAccessInquiry,
  canTransitionStatus,
  createInquirySchema,
  inquiryIdParamSchema,
  listInquiriesQuerySchema,
  loginSchema,
  toSafeUser,
  updateStatusSchema,
} from "./domain/inquiry.js";
import { AppError, errorHandler } from "./errors.js";
import type { InquiryRepository, UserRepository } from "./repositories/types.js";

export interface AppDependencies {
  userRepo: UserRepository;
  inquiryRepo: InquiryRepository;
  jwtSecret: string;
  corsOrigin: string;
  duplicateWindowMs?: number;
}

export function createApp(deps: AppDependencies) {
  const app = express();
  const duplicateWindowMs = deps.duplicateWindowMs ?? 60_000;
  const requireAuth = createAuthMiddleware(deps.jwtSecret);

  app.use(
    cors({
      origin: deps.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // --- Authentication ---
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const user = await deps.userRepo.findByEmail(email.toLowerCase());

      if (!user) {
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "Invalid email or password."
        );
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "Invalid email or password."
        );
      }

      const safeUser = toSafeUser(user);
      const token = signSessionToken(safeUser, deps.jwtSecret);
      res.cookie(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 12 * 60 * 60 * 1000,
      });

      res.json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    res.status(204).send();
  });

  app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // --- Inquiries ---
  app.get(
    "/api/inquiries",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const query = listInquiriesQuerySchema.parse(req.query);
        const user = req.user!;

        const inquiries = await deps.inquiryRepo.list({
          createdById: user.role === "MANAGER" ? undefined : user.id,
          status: query.status,
          q: query.q,
        });

        res.json({ inquiries });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/inquiries",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = createInquirySchema.parse(req.body);
        const user = req.user!;

        const since = new Date(Date.now() - duplicateWindowMs);
        const duplicate = await deps.inquiryRepo.findRecentDuplicate({
          createdById: user.id,
          customerContact: input.customerContact,
          subject: input.subject,
          since,
        });

        if (duplicate) {
          throw new AppError(
            409,
            "DUPLICATE_INQUIRY",
            "An identical inquiry for this customer and subject was just recorded. Open the existing record instead."
          );
        }

        const inquiry = await deps.inquiryRepo.create({
          ...input,
          createdById: user.id,
        });

        res.status(201).json({ inquiry });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    "/api/inquiries/:id",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const { id } = inquiryIdParamSchema.parse(req.params);
        const user = req.user!;

        const inquiry = await deps.inquiryRepo.findById(id);
        if (!inquiry) {
          throw new AppError(404, "NOT_FOUND", "Inquiry not found.");
        }

        if (!canAccessInquiry(user, inquiry)) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "You do not have permission to view this inquiry."
          );
        }

        res.json({ inquiry });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    "/api/inquiries/:id/status",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const { id } = inquiryIdParamSchema.parse(req.params);
        const { status: nextStatus, version: expectedVersion } =
          updateStatusSchema.parse(req.body);
        const user = req.user!;

        const existing = await deps.inquiryRepo.findById(id);
        if (!existing) {
          throw new AppError(404, "NOT_FOUND", "Inquiry not found.");
        }

        if (!canAccessInquiry(user, existing)) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "You do not have permission to update this inquiry."
          );
        }

        if (existing.version !== expectedVersion) {
          throw new AppError(
            409,
            "STALE_INQUIRY",
            "This inquiry was updated in another session. Refresh to see the latest status before saving."
          );
        }

        if (!canTransitionStatus(existing.status, nextStatus)) {
          const allowed = ALLOWED_TRANSITIONS[existing.status].join(", ");
          throw new AppError(
            400,
            "INVALID_TRANSITION",
            `Cannot change status from ${existing.status} to ${nextStatus}. Allowed next status: ${allowed}.`
          );
        }

        const updated = await deps.inquiryRepo.updateStatusOptimistic({
          id,
          status: nextStatus,
          expectedVersion,
        });

        if (!updated) {
          throw new AppError(
            409,
            "STALE_INQUIRY",
            "This inquiry was updated in another session. Refresh to see the latest status before saving."
          );
        }

        res.json({ inquiry: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Endpoint not found."));
  });

  app.use(errorHandler);

  return app;
}
