"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { InquiryForm } from "@/components/InquiryForm";
import { api } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";

export default function NewInquiryPage() {
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const upsertInquiry = useAppStore((s) => s.upsertInquiry);
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-stone-500">Loading workspace...</p>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <Link
            href="/inquiries"
            className="inline-flex items-center gap-1 text-sm font-medium text-stone-500 transition hover:text-stone-900"
          >
            ← Back to inquiries
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-stone-900">
            Record New Inquiry
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Capture the customer details and request. New inquiries start in{" "}
            <span className="font-medium text-stone-800">New</span> status.
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <InquiryForm
            onSubmitInquiry={(payload) => api.createInquiry(payload)}
            onSuccess={(created) => {
              upsertInquiry(created);
              router.push(`/inquiries/${created.id}`);
            }}
            onCancel={() => router.push("/inquiries")}
          />
        </div>
      </main>
    </div>
  );
}
