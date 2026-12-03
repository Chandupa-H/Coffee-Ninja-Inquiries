"use client";

import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import type { CreateInquiryPayload, Inquiry } from "@/lib/types";

const CONTACT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const CONTACT_PHONE_ALLOWED_REGEX = /^\+?[\d\s()-]+$/;
const CUSTOMER_NAME_REGEX = /^[\p{L}][\p{L}\s.'-]*$/u;
const HAS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

function isValidContact(value: string): boolean {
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

const fieldSchemas = {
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
};

const inquiryFormSchema = z.object(fieldSchemas);

type FieldName = keyof typeof fieldSchemas;
const FIELD_ORDER: FieldName[] = [
  "customerName",
  "customerContact",
  "subject",
  "description",
];

interface InquiryFormProps {
  onSubmitInquiry: (payload: CreateInquiryPayload) => Promise<Inquiry>;
  onSuccess?: (created: Inquiry) => void;
  onCancel?: () => void;
}

export function InquiryForm({
  onSubmitInquiry,
  onSuccess,
  onCancel,
}: InquiryFormProps) {
  const [values, setValues] = useState<CreateInquiryPayload>({
    customerName: "",
    customerContact: "",
    subject: "",
    description: "",
  });
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>(
    {}
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const inputRefs = useRef<
    Partial<Record<FieldName, HTMLInputElement | HTMLTextAreaElement | null>>
  >({});

  function validateField(name: FieldName, value: string): string[] {
    const result = fieldSchemas[name].safeParse(value);
    return result.success ? [] : result.error.issues.map((i) => i.message);
  }

  function handleChange(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (touched[name] || fieldErrors[name]?.length) {
      const errs = validateField(name, value);
      setFieldErrors((prev) => ({ ...prev, [name]: errs }));
    }
  }

  function handleBlur(name: FieldName) {
    setTouched((prev) => ({ ...prev, [name]: true }));
    const errs = validateField(name, values[name]);
    setFieldErrors((prev) => ({ ...prev, [name]: errs }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = inquiryFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setTouched({
        customerName: true,
        customerContact: true,
        subject: true,
        description: true,
      });
      setFieldErrors(nextErrors);

      const firstInvalid = FIELD_ORDER.find((f) => nextErrors[f]?.length);
      if (firstInvalid) {
        inputRefs.current[firstInvalid]?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const created = await onSubmitInquiry(parsed.data);
      onSuccess?.(created);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.details) {
          setFieldErrors(err.details);
        }
      } else {
        setFormError("Unable to save inquiry. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function inputClass(name: FieldName) {
    const hasError = Boolean(fieldErrors[name]?.[0]);
    return `mt-1.5 block w-full rounded-md border px-3 py-2 text-sm text-stone-900 shadow-sm focus:outline-none focus:ring-1 ${
      hasError
        ? "border-red-500 focus:border-red-600 focus:ring-red-500"
        : "border-stone-300 focus:border-stone-700 focus:ring-stone-700"
    }`;
  }

  const trimmedDescLen = values.description.trim().length;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {formError}
        </div>
      )}

      <div>
        <label
          htmlFor="customerName"
          className="block text-sm font-medium text-stone-800"
        >
          Customer name <span className="text-red-600">*</span>
        </label>
        <input
          ref={(el) => {
            inputRefs.current.customerName = el;
          }}
          id="customerName"
          name="customerName"
          type="text"
          maxLength={120}
          value={values.customerName}
          onChange={(e) => handleChange("customerName", e.target.value)}
          onBlur={() => handleBlur("customerName")}
          placeholder="e.g. Amina Jayasinghe"
          aria-invalid={Boolean(fieldErrors.customerName?.[0])}
          aria-describedby={
            fieldErrors.customerName?.[0] ? "customerName-error" : undefined
          }
          className={inputClass("customerName")}
        />
        {fieldErrors.customerName?.[0] && (
          <p id="customerName-error" className="mt-1 text-xs text-red-700">
            {fieldErrors.customerName[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="customerContact"
          className="block text-sm font-medium text-stone-800"
        >
          Contact (email or phone) <span className="text-red-600">*</span>
        </label>
        <input
          ref={(el) => {
            inputRefs.current.customerContact = el;
          }}
          id="customerContact"
          name="customerContact"
          type="text"
          maxLength={120}
          value={values.customerContact}
          onChange={(e) => handleChange("customerContact", e.target.value)}
          onBlur={() => handleBlur("customerContact")}
          placeholder="e.g. amina@example.com or +94 77 123 4567"
          aria-invalid={Boolean(fieldErrors.customerContact?.[0])}
          aria-describedby={
            fieldErrors.customerContact?.[0]
              ? "customerContact-error"
              : "customerContact-hint"
          }
          className={inputClass("customerContact")}
        />
        {fieldErrors.customerContact?.[0] ? (
          <p id="customerContact-error" className="mt-1 text-xs text-red-700">
            {fieldErrors.customerContact[0]}
          </p>
        ) : (
          <p id="customerContact-hint" className="mt-1 text-xs text-stone-500">
            Accepts an email address or a 7–15 digit phone number.
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="subject"
          className="block text-sm font-medium text-stone-800"
        >
          Subject <span className="text-red-600">*</span>
        </label>
        <input
          ref={(el) => {
            inputRefs.current.subject = el;
          }}
          id="subject"
          name="subject"
          type="text"
          maxLength={160}
          value={values.subject}
          onChange={(e) => handleChange("subject", e.target.value)}
          onBlur={() => handleBlur("subject")}
          placeholder="Short summary of the customer request"
          aria-invalid={Boolean(fieldErrors.subject?.[0])}
          aria-describedby={
            fieldErrors.subject?.[0] ? "subject-error" : undefined
          }
          className={inputClass("subject")}
        />
        {fieldErrors.subject?.[0] && (
          <p id="subject-error" className="mt-1 text-xs text-red-700">
            {fieldErrors.subject[0]}
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-stone-800"
          >
            Description <span className="text-red-600">*</span>
          </label>
          <span
            className={`text-xs ${
              trimmedDescLen > 0 && trimmedDescLen < 10
                ? "text-amber-700"
                : "text-stone-500"
            }`}
          >
            {trimmedDescLen} / 2000
          </span>
        </div>
        <textarea
          ref={(el) => {
            inputRefs.current.description = el;
          }}
          id="description"
          name="description"
          rows={4}
          maxLength={2000}
          value={values.description}
          onChange={(e) => handleChange("description", e.target.value)}
          onBlur={() => handleBlur("description")}
          placeholder="What did the customer ask for, and what context should staff know?"
          aria-invalid={Boolean(fieldErrors.description?.[0])}
          aria-describedby={
            fieldErrors.description?.[0] ? "description-error" : undefined
          }
          className={inputClass("description")}
        />
        {fieldErrors.description?.[0] && (
          <p id="description-error" className="mt-1 text-xs text-red-700">
            {fieldErrors.description[0]}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Saving..." : "Record Inquiry"}
        </button>
      </div>
    </form>
  );
}
