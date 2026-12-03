"use client";

import { useEffect, type ReactNode } from "react";
import { useAppStore } from "@/store/useAppStore";

export function AuthProvider({ children }: { children: ReactNode }) {
  const checkSession = useAppStore((s) => s.checkSession);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  return <>{children}</>;
}
