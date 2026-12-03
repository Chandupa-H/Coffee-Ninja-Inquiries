"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";

export default function HomePage() {
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const router = useRouter();

  useEffect(() => {
    if (!authLoading) {
      router.replace(user ? "/inquiries" : "/login");
    }
  }, [authLoading, user, router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <p className="text-sm text-stone-500">Loading workspace...</p>
    </main>
  );
}
