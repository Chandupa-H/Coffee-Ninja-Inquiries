import type {
  CreateInquiryInput,
  InquiryRecord,
  InquiryStatus,
  UserRecord,
} from "../domain/inquiry.js";

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
}

export interface ListInquiriesFilter {
  createdById?: string;
  status?: InquiryStatus;
  q?: string;
}

export interface InquiryRepository {
  list(filter: ListInquiriesFilter): Promise<InquiryRecord[]>;
  findById(id: string): Promise<InquiryRecord | null>;
  findRecentDuplicate(params: {
    createdById: string;
    customerContact: string;
    subject: string;
    since: Date;
  }): Promise<InquiryRecord | null>;
  create(
    input: CreateInquiryInput & { createdById: string }
  ): Promise<InquiryRecord>;
  updateStatusOptimistic(params: {
    id: string;
    status: InquiryStatus;
    expectedVersion: number;
  }): Promise<InquiryRecord | null>;
}
