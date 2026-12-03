"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { StatusBadge } from "@/components/StatusBadge";
import type { InquiryStatus } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

const STATUS_FILTERS: { value: InquiryStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "NEW", label: "New" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
];

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function InquiriesPage() {
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const inquiries = useAppStore((s) => s.inquiries);
  const inquiriesLoaded = useAppStore((s) => s.inquiriesLoaded);
  const inquiriesLoading = useAppStore((s) => s.inquiriesLoading);
  const inquiriesError = useAppStore((s) => s.inquiriesError);
  const statusFilter = useAppStore((s) => s.statusFilter);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setStatusFilter = useAppStore((s) => s.setStatusFilter);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const clearFilters = useAppStore((s) => s.clearFilters);
  const fetchInquiries = useAppStore((s) => s.fetchInquiries);

  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    let cancelled = false;
    void fetchInquiries().then((result) => {
      if (!cancelled && result === "unauthenticated") {
        router.replace("/login");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchInquiries, router]);

  const counts = useMemo(() => {
    const map: Record<InquiryStatus | "", number> = {
      "": inquiries.length,
      NEW: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
    };
    for (const item of inquiries) {
      map[item.status] += 1;
    }
    return map;
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack =
          `${item.customerName} ${item.customerContact} ${item.subject}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [inquiries, statusFilter, searchQuery]);

  if (authLoading && !inquiriesLoaded) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-stone-500">Loading workspace...</p>
      </main>
    );
  }

  if (!user && !authLoading) {
    return null;
  }

  const hasFilters = Boolean(statusFilter || searchQuery.trim());
  const showInitialSkeleton = !inquiriesLoaded && inquiriesLoading;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
              Customer Inquiries
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              {user?.role === "MANAGER"
                ? "Viewing all inquiries across the team."
                : "Viewing inquiries recorded by you."}
            </p>
          </div>
          <Link
            href="/inquiries/new"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-stone-800"
          >
            <span aria-hidden="true">+</span>
            <span>New Inquiry</span>
          </Link>
        </div>

        {/* Filter toolbar */}
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-stone-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Filter by status"
          >
            {STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter.value;
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => setStatusFilter(filter.value)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-stone-900 text-white shadow-sm"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  }`}
                >
                  {filter.label}
                  {inquiriesLoaded && (
                    <span
                      className={`ml-1.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                        active
                          ? "bg-white/15 text-stone-200"
                          : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {counts[filter.value]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="search-inquiries" className="sr-only">
              Search inquiries
            </label>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clipRule="evenodd"
              />
            </svg>
            <input
              id="search-inquiries"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, contact, subject..."
              className="block w-full rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-stone-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-700"
            />
          </div>
        </div>

        {/* Content */}
        <div className="mt-5">
          {inquiriesError ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center"
            >
              <p>{inquiriesError}</p>
              <button
                type="button"
                onClick={() => void fetchInquiries()}
                className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          ) : showInitialSkeleton ? (
            <div
              className="space-y-2.5"
              aria-busy="true"
              aria-label="Loading inquiries"
            >
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-24 animate-pulse rounded-xl border border-stone-200/80 bg-white"
                />
              ))}
            </div>
          ) : filteredInquiries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
              <p className="text-sm font-semibold text-stone-900">
                {hasFilters
                  ? "No inquiries match your current filter"
                  : "No inquiries recorded yet"}
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {hasFilters
                  ? "Try clearing your search or switching to another status."
                  : "Record your first customer inquiry to start tracking its progress."}
              </p>
              <div className="mt-5">
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Clear filters
                  </button>
                ) : (
                  <Link
                    href="/inquiries/new"
                    className="inline-flex rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
                  >
                    Record Inquiry
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-sm">
              <ul className="divide-y divide-stone-100">
                {filteredInquiries.map((inquiry) => (
                  <li key={inquiry.id}>
                    <Link
                      href={`/inquiries/${inquiry.id}`}
                      className="group flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-stone-50/80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="truncate text-sm font-semibold text-stone-900 group-hover:text-stone-950">
                            {inquiry.subject}
                          </p>
                          <StatusBadge status={inquiry.status} />
                        </div>
                        <p className="mt-1 text-sm text-stone-600">
                          <span className="font-medium text-stone-800">
                            {inquiry.customerName}
                          </span>
                          <span className="mx-1.5 text-stone-300">·</span>
                          <span className="text-stone-500">
                            {inquiry.customerContact}
                          </span>
                        </p>
                        <p className="mt-1 truncate text-xs text-stone-500">
                          {inquiry.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <div className="hidden text-right text-xs text-stone-500 sm:block">
                          {user?.role === "MANAGER" && (
                            <p className="font-medium text-stone-700">
                              {inquiry.createdByName}
                            </p>
                          )}
                          <p>{formatDate(inquiry.updatedAt)}</p>
                        </div>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-500"
                        >
                          <path
                            fillRule="evenodd"
                            d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
