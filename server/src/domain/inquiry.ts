import { z } from "zod";

export type UserRole = "STAFF" | "MANAGER";
export type InquiryStatus = "NEW" | "IN_PROGRESS" | "RESOLVED";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface InquiryRecord {
  id: string;
  customerName: string;
  customerContact: string;
  subject: string;
  description: string;
  status: InquiryStatus;
  version: number;
  createdById: string;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export const ALLOWED_TRANSITIONS: Record<InquiryStatus, readonly InquiryStatus[]> = {
  NEW: ["IN_PROGRESS"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["IN_PROGRESS"],
};

export function canTransitionStatus(
  from: InquiryStatus,
  to: InquiryStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function canAccessInquiry(
  user: Pick<SafeUser, "id" | "role">,
  inquiry: Pick<InquiryRecord, "createdById">
): boolean {
  if (user.role === "MANAGER") {
    return true;
  }
  return inquiry.createdById === user.id;
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

const CONTACT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const CONTACT_PHONE_ALLOWED_REGEX = /^\+?[\d\s()-]+$/;
const CUSTOMER_NAME_REGEX = /^[\p{L}][\p{L}\s.'-]*$/u;
const HAS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

export function isValidContact(value: string): boolean {
  const trimmed = value.trim();
  if (CONTACT_EMAIL_REGEX.test(trimmed)) {
    return true;
  }
  if (!CONTACT_PHONE_ALLOWED_REGEX.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const createInquirySchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(120, "Customer name must be 120 characters or fewer.")
    .refine(
      (v) => CUSTOMER_NAME_REGEX.test(v),
      "Customer name should contain only letters, spaces, apostrophes, periods, or hyphens."
    ),
  customerContact: z
    .string()
    .trim()
    .min(1, "Contact email or phone number is required.")
    .max(120, "Contact must be 120 characters or fewer.")
    .refine(
      isValidContact,
      "Enter a valid email address (e.g. name@example.com) or phone number (7–15 digits)."
    ),
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters.")
    .max(160, "Subject must be 160 characters or fewer.")
    .refine(
      (v) => HAS_ALPHANUMERIC_REGEX.test(v),
      "Subject must include letters or numbers."
    ),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000, "Description must be 2000 characters or fewer.")
    .refine(
      (v) => HAS_ALPHANUMERIC_REGEX.test(v),
      "Description must include readable details."
    ),
});

export const updateStatusSchema = z.object({
  status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]),
  version: z.number().int().positive("A valid record version is required."),
});

export const inquiryIdParamSchema = z.object({
  id: z.string().uuid("Invalid inquiry ID format."),
});

export const listInquiriesQuerySchema = z.object({
  status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]).optional(),
  q: z.string().trim().max(120).optional(),
});

export type CreateInquiryInput = z.infer<typeof createInquirySchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
