"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { api, ApiError } from "@/lib/api";
import {
  NEXT_STATUS_ACTION,
  STATUS_LABELS,
  type Inquiry,
  type InquiryStatus,
} from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

const LIFECYCLE_STEPS: InquiryStatus[] = ["NEW", "IN_PROGRESS", "RESOLVED"];

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function getContactHref(contact: string): string | null {
  const trimmed = contact.trim();
  if (trimmed.includes("@")) {
    return `mailto:${trimmed}`;
  }
  const digits = trimmed.replace(/[^\d+]/g, "");
  return digits.length >= 7 ? `tel:${digits}` : null;
}

export default function InquiryDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const cachedInquiry = useAppStore((s) =>
    s.inquiries.find((item) => item.id === id)
  );
  const upsertInquiry = useAppStore((s) => s.upsertInquiry);
  const router = useRouter();

  const [inquiry, setInquiry] = useState<Inquiry | null>(cachedInquiry ?? null);
  const [loading, setLoading] = useState(!cachedInquiry);
  const [loadError, setLoadError] = useState<{
    status: number;
    message: string;
  } | null>(null);

  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<{
    isStale: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const fetchInquiry = useCallback(async () => {
    if (!id) return;
    setLoadError(null);
    setUpdateError(null);
    try {
      const data = await api.getInquiry(id);
      setInquiry(data);
      upsertInquiry(data);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError({ status: err.status, message: err.message });
      } else {
        setLoadError({
          status: 500,
          message: "Unable to load this inquiry. Please try again.",
        });
      }
      setInquiry(null);
    } finally {
      setLoading(false);
    }
  }, [id, router, upsertInquiry]);

  useEffect(() => {
    void fetchInquiry();
  }, [fetchInquiry]);

  async function handleStatusTransition() {
    if (!inquiry) return;
    const action = NEXT_STATUS_ACTION[inquiry.status];
    setUpdating(true);
    setUpdateError(null);
    try {
      const updated = await api.updateInquiryStatus(
        inquiry.id,
        action.target,
        inquiry.version
      );
      setInquiry(updated);
      upsertInquiry(updated);
    } catch (err) {
      if (err instanceof ApiError) {
        setUpdateError({
          isStale: err.code === "STALE_INQUIRY",
          message: err.message,
        });
      } else {
        setUpdateError({
          isStale: false,
          message: "Failed to update status. Please try again.",
        });
      }
    } finally {
      setUpdating(false);
    }
  }

  if (authLoading && !inquiry) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-stone-500">Loading workspace...</p>
      </main>
    );
  }

  if (!user && !authLoading) {
    return null;
  }

  const activeStepIndex = inquiry
    ? LIFECYCLE_STEPS.indexOf(inquiry.status)
    : -1;
  const contactHref = inquiry ? getContactHref(inquiry.customerContact) : null;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <Link
            href="/inquiries"
            className="inline-flex items-center gap-1 text-sm font-medium text-stone-500 transition hover:text-stone-900"
          >
            ← Back to inquiries
          </Link>
        </div>

        {loading ? (
          <div
            className="h-64 animate-pulse rounded-xl border border-stone-200/80 bg-white"
            aria-busy="true"
            aria-label="Loading inquiry"
          />
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-stone-200/80 bg-white p-8 text-center shadow-sm"
          >
            <h1 className="text-lg font-semibold text-stone-900">
              {loadError.status === 403
                ? "Access Denied"
                : loadError.status === 404 || loadError.status === 400
                  ? "Inquiry Not Found"
                  : "Could Not Load Inquiry"}
            </h1>
            <p className="mt-2 text-sm text-stone-600">{loadError.message}</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/inquiries"
                className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
              >
                Return to Overview
              </Link>
              {loadError.status >= 500 || loadError.status === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    void fetchInquiry();
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Retry
                </button>
              ) : null}
            </div>
          </div>
        ) : inquiry ? (
          <div className="space-y-5">
            {/* Inquiry details card */}
            <div className="rounded-xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-stone-900">
                    {inquiry.subject}
                  </h1>
                  <p className="mt-1 text-xs text-stone-500">
                    Recorded by{" "}
                    <span className="font-medium text-stone-700">
                      {inquiry.createdByName}
                    </span>{" "}
                    on {formatDateTime(inquiry.createdAt)}
                  </p>
                </div>
                <StatusBadge status={inquiry.status} />
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-stone-50/80 px-3.5 py-2.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">
                    Customer
                  </dt>
                  <dd className="mt-0.5 font-medium text-stone-900">
                    {inquiry.customerName}
                  </dd>
                </div>
                <div className="rounded-lg bg-stone-50/80 px-3.5 py-2.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">
                    Contact
                  </dt>
                  <dd className="mt-0.5 font-medium text-stone-900">
                    {contactHref ? (
                      <a
                        href={contactHref}
                        className="underline decoration-stone-300 underline-offset-2 hover:decoration-stone-700"
                      >
                        {inquiry.customerContact}
                      </a>
                    ) : (
                      inquiry.customerContact
                    )}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">
                    Description
                  </dt>
                  <dd className="mt-1.5 whitespace-pre-wrap leading-relaxed text-stone-800">
                    {inquiry.description}
                  </dd>
                </div>
              </dl>

              <p className="mt-6 border-t border-stone-100 pt-3.5 text-xs text-stone-400">
                Last updated {formatDateTime(inquiry.updatedAt)} · Revision{" "}
                {inquiry.version}
              </p>
            </div>

            {/* Lifecycle controls */}
            <div className="rounded-xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-stone-900">
                  Inquiry Lifecycle
                </h2>
                <span className="text-xs text-stone-400">
                  Step {activeStepIndex + 1} of {LIFECYCLE_STEPS.length}
                </span>
              </div>

              {/* Clean 3-step visual progress bar */}
              <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Lifecycle progress">
                {LIFECYCLE_STEPS.map((step, index) => {
                  const isCompleted = index < activeStepIndex;
                  const isCurrent = index === activeStepIndex;
                  return (
                    <li key={step} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          isCurrent
                            ? "bg-stone-900"
                            : isCompleted
                              ? "bg-stone-500"
                              : "bg-stone-200"
                        }`}
                      />
                      <p
                        className={`text-xs font-medium ${
                          isCurrent
                            ? "text-stone-900"
                            : isCompleted
                              ? "text-stone-600"
                              : "text-stone-400"
                        }`}
                      >
                        {STATUS_LABELS[step]}
                      </p>
                    </li>
                  );
                })}
              </ol>

              <p className="mt-4 text-sm text-stone-600">
                {NEXT_STATUS_ACTION[inquiry.status].helper}
              </p>

              {updateError && (
                <div
                  role="alert"
                  className={`mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-center ${
                    updateError.isStale
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  <p>{updateError.message}</p>
                  {updateError.isStale && (
                    <button
                      type="button"
                      onClick={() => void fetchInquiry()}
                      className="shrink-0 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                    >
                      Refresh Inquiry
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4">
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => void handleStatusTransition()}
                  className="rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-60"
                >
                  {updating
                    ? "Updating..."
                    : NEXT_STATUS_ACTION[inquiry.status].label}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
