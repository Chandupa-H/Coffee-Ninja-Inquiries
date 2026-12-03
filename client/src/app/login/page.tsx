"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";

const SEEDED_ACCOUNTS = [
  {
    name: "Maya Perera",
    role: "Staff",
    email: "maya@coffeeninja.local",
    password: "Staff123!",
  },
  {
    name: "Devon Silva",
    role: "Staff",
    email: "devon@coffeeninja.local",
    password: "Staff123!",
  },
  {
    name: "Nisha Fernando",
    role: "Manager",
    email: "nisha@coffeeninja.local",
    password: "Manager123!",
  },
];

export default function LoginPage() {
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const login = useAppStore((s) => s.login);
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/inquiries");
    }
  }, [authLoading, user, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.push("/inquiries");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            Coffee Ninja Inquiries
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            Sign in with your staff account to record and track customer
            requests.
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-stone-800"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maya@coffeeninja.local"
                className="mt-1.5 block w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 transition focus:border-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-800"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-stone-800"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 transition focus:border-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-800"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white/70 p-4 text-xs">
          <p className="font-semibold text-stone-700">
            Seeded test accounts{" "}
            <span className="font-normal text-stone-500">(click to fill)</span>
          </p>
          <div className="mt-2.5 space-y-1.5">
            {SEEDED_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => {
                  setEmail(acct.email);
                  setPassword(acct.password);
                  setError(null);
                }}
                className="flex w-full items-center justify-between rounded-lg border border-transparent px-2.5 py-2 text-left transition hover:border-stone-200 hover:bg-white"
              >
                <div>
                  <span className="font-medium text-stone-900">{acct.name}</span>
                  <span className="ml-2 text-stone-500">{acct.email}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    acct.role === "Manager"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {acct.role}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
