import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Coffee Ninja — Customer Inquiry Management",
  description: "Track and resolve customer inquiries cleanly.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={plusJakarta.className}>
      <body className="min-h-screen antialiased selection:bg-amber-100 selection:text-stone-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
