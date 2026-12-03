import type { PrismaClient } from "@prisma/client";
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

function mapInquiry(row: {
  id: string;
  customerName: string;
  customerContact: string;
  subject: string;
  description: string;
  status: InquiryStatus;
  version: number;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: { name: string };
}): InquiryRecord {
  return {
    id: row.id,
    customerName: row.customerName,
    customerContact: row.customerContact,
    subject: row.subject,
    description: row.description,
    status: row.status,
    version: row.version,
    createdById: row.createdById,
    createdByName: row.createdBy.name,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }
}

export class PrismaInquiryRepository implements InquiryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(filter: ListInquiriesFilter): Promise<InquiryRecord[]> {
    const query = filter.q?.trim();
    const rows = await this.prisma.inquiry.findMany({
      where: {
        ...(filter.createdById ? { createdById: filter.createdById } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(query
          ? {
              OR: [
                { customerName: { contains: query, mode: "insensitive" } },
                { customerContact: { contains: query, mode: "insensitive" } },
                { subject: { contains: query, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { createdBy: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
    });

    return rows.map(mapInquiry);
  }

  async findById(id: string): Promise<InquiryRecord | null> {
    const row = await this.prisma.inquiry.findUnique({
      where: { id },
      include: { createdBy: { select: { name: true } } },
    });
    return row ? mapInquiry(row) : null;
  }

  async findRecentDuplicate(params: {
    createdById: string;
    customerContact: string;
    subject: string;
    since: Date;
  }): Promise<InquiryRecord | null> {
    const row = await this.prisma.inquiry.findFirst({
      where: {
        createdById: params.createdById,
        customerContact: {
          equals: params.customerContact,
          mode: "insensitive",
        },
        subject: { equals: params.subject, mode: "insensitive" },
        createdAt: { gte: params.since },
      },
      include: { createdBy: { select: { name: true } } },
    });
    return row ? mapInquiry(row) : null;
  }

  async create(
    input: CreateInquiryInput & { createdById: string }
  ): Promise<InquiryRecord> {
    const row = await this.prisma.inquiry.create({
      data: {
        customerName: input.customerName,
        customerContact: input.customerContact,
        subject: input.subject,
        description: input.description,
        createdById: input.createdById,
      },
      include: { createdBy: { select: { name: true } } },
    });
    return mapInquiry(row);
  }

  async updateStatusOptimistic(params: {
    id: string;
    status: InquiryStatus;
    expectedVersion: number;
  }): Promise<InquiryRecord | null> {
    const result = await this.prisma.inquiry.updateMany({
      where: {
        id: params.id,
        version: params.expectedVersion,
      },
      data: {
        status: params.status,
        version: { increment: 1 },
      },
    });

    if (result.count === 0) {
      return null;
    }

    return this.findById(params.id);
  }
}
