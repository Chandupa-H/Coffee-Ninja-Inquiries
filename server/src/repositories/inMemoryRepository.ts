import { randomUUID } from "node:crypto";
import type {
  CreateInquiryInput,
  InquiryRecord,
  InquiryStatus,
  UserRecord,
} from "../domain/inquiry.js";
import type {
  InquiryRepository,
  ListInquiriesFilter,
  UserRepository,
} from "./types.js";

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserRecord>();

  constructor(initialUsers: UserRecord[] = []) {
    for (const user of initialUsers) {
      this.users.set(user.id, user);
    }
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return user;
      }
    }
    return null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }
}

export class InMemoryInquiryRepository implements InquiryRepository {
  private readonly inquiries = new Map<string, InquiryRecord>();

  constructor(
    private readonly userNames: Map<string, string>,
    initialInquiries: InquiryRecord[] = []
  ) {
    for (const inquiry of initialInquiries) {
      this.inquiries.set(inquiry.id, { ...inquiry });
    }
  }

  async list(filter: ListInquiriesFilter): Promise<InquiryRecord[]> {
    const q = filter.q?.trim().toLowerCase();
    return Array.from(this.inquiries.values())
      .filter((item) => {
        if (filter.createdById && item.createdById !== filter.createdById) {
          return false;
        }
        if (filter.status && item.status !== filter.status) {
          return false;
        }
        if (q) {
          const haystack = `${item.customerName} ${item.customerContact} ${item.subject}`.toLowerCase();
          if (!haystack.includes(q)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async findById(id: string): Promise<InquiryRecord | null> {
    const found = this.inquiries.get(id);
    return found ? { ...found } : null;
  }

  async findRecentDuplicate(params: {
    createdById: string;
    customerContact: string;
    subject: string;
    since: Date;
  }): Promise<InquiryRecord | null> {
    const targetContact = params.customerContact.toLowerCase();
    const targetSubject = params.subject.toLowerCase();

    for (const item of this.inquiries.values()) {
      if (
        item.createdById === params.createdById &&
        item.customerContact.toLowerCase() === targetContact &&
        item.subject.toLowerCase() === targetSubject &&
        item.createdAt.getTime() >= params.since.getTime()
      ) {
        return { ...item };
      }
    }
    return null;
  }

  async create(
    input: CreateInquiryInput & { createdById: string }
  ): Promise<InquiryRecord> {
    const now = new Date();
    const record: InquiryRecord = {
      id: randomUUID(),
      customerName: input.customerName,
      customerContact: input.customerContact,
      subject: input.subject,
      description: input.description,
      status: "NEW",
      version: 1,
      createdById: input.createdById,
      createdByName: this.userNames.get(input.createdById) ?? "Unknown Staff",
      createdAt: now,
      updatedAt: now,
    };
    this.inquiries.set(record.id, record);
    return { ...record };
  }

  async updateStatusOptimistic(params: {
    id: string;
    status: InquiryStatus;
    expectedVersion: number;
  }): Promise<InquiryRecord | null> {
    const existing = this.inquiries.get(params.id);
    if (!existing || existing.version !== params.expectedVersion) {
      return null;
    }

    const updated: InquiryRecord = {
      ...existing,
      status: params.status,
      version: existing.version + 1,
      updatedAt: new Date(),
    };
    this.inquiries.set(params.id, updated);
    return { ...updated };
  }
}
