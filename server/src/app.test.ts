import bcrypt from "bcryptjs";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import type { InquiryRecord, UserRecord } from "./domain/inquiry.js";
import {
  InMemoryInquiryRepository,
  InMemoryUserRepository,
} from "./repositories/inMemoryRepository.js";

const JWT_SECRET = "test-secret-key-for-vitest-123456";

const STAFF_A_ID = "11111111-1111-4111-8111-111111111111";
const STAFF_B_ID = "22222222-2222-4222-8222-222222222222";
const MANAGER_ID = "33333333-3333-4333-8333-333333333333";
const INQUIRY_B_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await bcrypt.hash("Password123!", 4);
});

function buildTestApp() {
  const users: UserRecord[] = [
    {
      id: STAFF_A_ID,
      email: "maya@coffeeninja.local",
      name: "Maya Perera",
      passwordHash,
      role: "STAFF",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    },
    {
      id: STAFF_B_ID,
      email: "devon@coffeeninja.local",
      name: "Devon Silva",
      passwordHash,
      role: "STAFF",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    },
    {
      id: MANAGER_ID,
      email: "nisha@coffeeninja.local",
      name: "Nisha Fernando",
      passwordHash,
      role: "MANAGER",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    },
  ];

  const userNames = new Map(users.map((u) => [u.id, u.name]));
  const seededInquiries: InquiryRecord[] = [
    {
      id: INQUIRY_B_ID,
      customerName: "Rohan Mendis",
      customerContact: "rohan@example.com",
      subject: "Machine descaling service",
      description: "Two-group espresso machine needs descaling this week.",
      status: "NEW",
      version: 1,
      createdById: STAFF_B_ID,
      createdByName: "Devon Silva",
      createdAt: new Date("2026-01-02T10:00:00Z"),
      updatedAt: new Date("2026-01-02T10:00:00Z"),
    },
  ];

  return createApp({
    userRepo: new InMemoryUserRepository(users),
    inquiryRepo: new InMemoryInquiryRepository(userNames, seededInquiries),
    jwtSecret: JWT_SECRET,
    corsOrigin: "http://localhost:3000",
  });
}

async function signInAs(app: ReturnType<typeof createApp>, email: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/login")
    .send({ email, password: "Password123!" });
  expect(res.status).toBe(200);
  return agent;
}

describe("Customer Inquiry API", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const app = buildTestApp();
    const res = await request(app).get("/api/inquiries");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("enforces ownership rules when a staff member opens a direct link to another staff member's inquiry", async () => {
    const app = buildTestApp();
    const maya = await signInAs(app, "maya@coffeeninja.local");
    const nisha = await signInAs(app, "nisha@coffeeninja.local");

    // Maya (STAFF) cannot view Devon's inquiry via direct URL
    const forbiddenRes = await maya.get(`/api/inquiries/${INQUIRY_B_ID}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe("FORBIDDEN");

    // Nisha (MANAGER) can view all inquiries
    const managerRes = await nisha.get(`/api/inquiries/${INQUIRY_B_ID}`);
    expect(managerRes.status).toBe(200);
    expect(managerRes.body.inquiry.id).toBe(INQUIRY_B_ID);
  });

  it("rejects invalid inquiry input independently on the backend with field details", async () => {
    const app = buildTestApp();
    const maya = await signInAs(app, "maya@coffeeninja.local");

    const res = await maya.post("/api/inquiries").send({
      customerName: "A",
      customerContact: "not-a-contact",
      subject: "Hi",
      description: "Too short",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.customerName).toBeDefined();
    expect(res.body.error.details.customerContact).toBeDefined();
    expect(res.body.error.details.subject).toBeDefined();
    expect(res.body.error.details.description).toBeDefined();
  });

  it("enforces status transitions and rejects stale concurrent updates with 409", async () => {
    const app = buildTestApp();
    const devon = await signInAs(app, "devon@coffeeninja.local");

    // Invalid direct jump NEW -> RESOLVED is blocked
    const invalidRes = await devon
      .patch(`/api/inquiries/${INQUIRY_B_ID}/status`)
      .send({ status: "RESOLVED", version: 1 });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe("INVALID_TRANSITION");

    // Tab 1 moves NEW -> IN_PROGRESS (version 1 -> 2)
    const tab1Res = await devon
      .patch(`/api/inquiries/${INQUIRY_B_ID}/status`)
      .send({ status: "IN_PROGRESS", version: 1 });
    expect(tab1Res.status).toBe(200);
    expect(tab1Res.body.inquiry.status).toBe("IN_PROGRESS");
    expect(tab1Res.body.inquiry.version).toBe(2);

    // Tab 2 still holds stale version 1 and attempts to update -> 409 Conflict
    const staleTabRes = await devon
      .patch(`/api/inquiries/${INQUIRY_B_ID}/status`)
      .send({ status: "IN_PROGRESS", version: 1 });
    expect(staleTabRes.status).toBe(409);
    expect(staleTabRes.body.error.code).toBe("STALE_INQUIRY");

    // Valid progression IN_PROGRESS -> RESOLVED -> reopen to IN_PROGRESS
    const resolveRes = await devon
      .patch(`/api/inquiries/${INQUIRY_B_ID}/status`)
      .send({ status: "RESOLVED", version: 2 });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.inquiry.status).toBe("RESOLVED");

    const reopenRes = await devon
      .patch(`/api/inquiries/${INQUIRY_B_ID}/status`)
      .send({ status: "IN_PROGRESS", version: 3 });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.inquiry.status).toBe("IN_PROGRESS");
  });

  it("prevents accidental rapid duplicate submissions and handles invalid/missing IDs predictably", async () => {
    const app = buildTestApp();
    const maya = await signInAs(app, "maya@coffeeninja.local");

    const payload = {
      customerName: "Saman Kumara",
      customerContact: "saman@example.com",
      subject: "Grinder calibration request",
      description: "Needs burr alignment and calibration for cafe opening.",
    };

    const first = await maya.post("/api/inquiries").send(payload);
    expect(first.status).toBe(201);

    const duplicate = await maya.post("/api/inquiries").send(payload);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_INQUIRY");

    const badId = await maya.get("/api/inquiries/not-a-uuid");
    expect(badId.status).toBe(400);

    const missingId = await maya.get(
      "/api/inquiries/99999999-9999-4999-8999-999999999999"
    );
    expect(missingId.status).toBe(404);
  });
});
