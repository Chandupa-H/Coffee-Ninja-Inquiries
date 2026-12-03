"use client";

import { create } from "zustand";
import { api, ApiError } from "@/lib/api";
import type { Inquiry, InquiryStatus, SafeUser } from "@/lib/types";

interface AppState {
  // Auth state
  user: SafeUser | null;
  authLoading: boolean;
  authChecked: boolean;

  // Inquiries state (cached across route navigation)
  inquiries: Inquiry[];
  inquiriesLoaded: boolean;
  inquiriesLoading: boolean;
  inquiriesError: string | null;
  statusFilter: InquiryStatus | "";
  searchQuery: string;

  // Auth actions
  checkSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<SafeUser>;
  logout: () => Promise<void>;

  // Inquiry actions
  setStatusFilter: (status: InquiryStatus | "") => void;
  setSearchQuery: (query: string) => void;
  clearFilters: () => void;
  fetchInquiries: () => Promise<"ok" | "unauthenticated" | "error">;
  upsertInquiry: (inquiry: Inquiry) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  authLoading: true,
  authChecked: false,

  inquiries: [],
  inquiriesLoaded: false,
  inquiriesLoading: false,
  inquiriesError: null,
  statusFilter: "",
  searchQuery: "",

  async checkSession() {
    if (get().authChecked) return;
    set({ authLoading: true });
    try {
      const current = await api.me();
      set({ user: current, authLoading: false, authChecked: true });
    } catch {
      set({ user: null, authLoading: false, authChecked: true });
    }
  },

  async login(email, password) {
    const loggedIn = await api.login(email, password);
    set({
      user: loggedIn,
      authLoading: false,
      authChecked: true,
      // Reset inquiry cache when switching accounts
      inquiries: [],
      inquiriesLoaded: false,
      inquiriesError: null,
      statusFilter: "",
      searchQuery: "",
    });
    return loggedIn;
  },

  async logout() {
    try {
      await api.logout();
    } finally {
      set({
        user: null,
        authLoading: false,
        authChecked: true,
        inquiries: [],
        inquiriesLoaded: false,
        inquiriesError: null,
        statusFilter: "",
        searchQuery: "",
      });
    }
  },

  setStatusFilter(status) {
    set({ statusFilter: status });
  },

  setSearchQuery(query) {
    set({ searchQuery: query });
  },

  clearFilters() {
    set({ statusFilter: "", searchQuery: "" });
  },

  async fetchInquiries() {
    set({ inquiriesLoading: true, inquiriesError: null });
    try {
      const data = await api.listInquiries();
      set({
        inquiries: data,
        inquiriesLoaded: true,
        inquiriesLoading: false,
      });
      return "ok";
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        set({
          user: null,
          authChecked: true,
          authLoading: false,
          inquiriesLoading: false,
        });
        return "unauthenticated";
      }
      set({
        inquiriesLoading: false,
        inquiriesError:
          err instanceof ApiError
            ? err.message
            : "Failed to load inquiries. Please try again.",
      });
      return "error";
    }
  },

  upsertInquiry(inquiry) {
    set((state) => {
      const exists = state.inquiries.some((item) => item.id === inquiry.id);
      const next = exists
        ? state.inquiries.map((item) =>
            item.id === inquiry.id ? inquiry : item
          )
        : [inquiry, ...state.inquiries];
      return { inquiries: next };
    });
  },
}));
