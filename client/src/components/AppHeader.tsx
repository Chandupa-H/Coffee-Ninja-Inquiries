"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AppHeader() {
  const user = useAppStore((s) => s.user);
  const logout = useAppStore((s) => s.logout);
  const router = useRouter();
  const pathname = usePathname();

  async function handleSignOut() {
    await logout();
    router.push("/login");
  }

  const isOverview =
    pathname === "/inquiries" ||
    (pathname.startsWith("/inquiries/") && pathname !== "/inquiries/new");
  const isNew = pathname === "/inquiries/new";

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-7">
          <Link
            href="/inquiries"
            className="text-sm font-semibold tracking-tight text-stone-900"
          >
            Coffee Ninja{" "}
            <span className="font-normal text-stone-400">· Inquiries</span>
          </Link>

          {user && (
            <nav className="hidden items-center gap-1 text-sm sm:flex">
              <Link
                href="/inquiries"
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  isOverview
                    ? "bg-stone-100 text-stone-900"
                    : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                }`}
              >
                Overview
              </Link>
              <Link
                href="/inquiries/new"
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  isNew
                    ? "bg-stone-100 text-stone-900"
                    : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                }`}
              >
                New Inquiry
              </Link>
            </nav>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-900 sm:flex">
                {getInitials(user.name)}
              </span>
              <div className="text-right text-sm leading-tight sm:text-left">
                <p className="font-medium text-stone-900">{user.name}</p>
                <p className="text-xs text-stone-500">
                  {user.role === "MANAGER"
                    ? "Manager · All Inquiries"
                    : "Staff · Own Inquiries"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-md border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-50"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
