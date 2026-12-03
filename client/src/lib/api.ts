import type {
  CreateInquiryPayload,
  Inquiry,
  InquiryStatus,
  SafeUser,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Check that the backend API is running and try again."
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errBody = data?.error;
    throw new ApiError(
      response.status,
      errBody?.code ?? "REQUEST_FAILED",
      errBody?.message ?? "Request failed. Please try again.",
      errBody?.details
    );
  }

  return data as T;
}

export const api = {
  async login(email: string, password: string): Promise<SafeUser> {
    const data = await requestJson<{ user: SafeUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return data.user;
  },

  async logout(): Promise<void> {
    await requestJson<void>("/api/auth/logout", { method: "POST" });
  },

  async me(): Promise<SafeUser> {
    const data = await requestJson<{ user: SafeUser }>("/api/auth/me");
    return data.user;
  },

  async listInquiries(params?: {
    status?: InquiryStatus | "";
    q?: string;
  }): Promise<Inquiry[]> {
    const search = new URLSearchParams();
    if (params?.status) {
      search.set("status", params.status);
    }
    if (params?.q?.trim()) {
      search.set("q", params.q.trim());
    }
    const qs = search.toString();
    const data = await requestJson<{ inquiries: Inquiry[] }>(
      `/api/inquiries${qs ? `?${qs}` : ""}`
    );
    return data.inquiries;
  },

  async createInquiry(payload: CreateInquiryPayload): Promise<Inquiry> {
    const data = await requestJson<{ inquiry: Inquiry }>("/api/inquiries", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.inquiry;
  },

  async getInquiry(id: string): Promise<Inquiry> {
    const data = await requestJson<{ inquiry: Inquiry }>(
      `/api/inquiries/${encodeURIComponent(id)}`
    );
    return data.inquiry;
  },

  async updateInquiryStatus(
    id: string,
    status: InquiryStatus,
    version: number
  ): Promise<Inquiry> {
    const data = await requestJson<{ inquiry: Inquiry }>(
      `/api/inquiries/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status, version }),
      }
    );
    return data.inquiry;
  },
};
