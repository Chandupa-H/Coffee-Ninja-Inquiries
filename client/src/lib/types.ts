export type UserRole = "STAFF" | "MANAGER";
export type InquiryStatus = "NEW" | "IN_PROGRESS" | "RESOLVED";

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface Inquiry {
  id: string;
  customerName: string;
  customerContact: string;
  subject: string;
  description: string;
  status: InquiryStatus;
  version: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInquiryPayload {
  customerName: string;
  customerContact: string;
  subject: string;
  description: string;
}

export const STATUS_LABELS: Record<InquiryStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
};

export const NEXT_STATUS_ACTION: Record<
  InquiryStatus,
  { target: InquiryStatus; label: string; helper: string }
> = {
  NEW: {
    target: "IN_PROGRESS",
    label: "Start Progress",
    helper: "Move this inquiry to In Progress once you begin handling it.",
  },
  IN_PROGRESS: {
    target: "RESOLVED",
    label: "Mark Resolved",
    helper: "Mark this inquiry as Resolved once the customer has been helped.",
  },
  RESOLVED: {
    target: "IN_PROGRESS",
    label: "Reopen Inquiry",
    helper: "Reopen this inquiry back to In Progress if follow-up is needed.",
  },
};
