import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { createApp } from "./app.js";
import {
  PrismaInquiryRepository,
  PrismaUserRepository,
} from "./repositories/prismaRepository.js";

const PORT = Number(process.env.PORT ?? 4000);
const JWT_SECRET = process.env.JWT_SECRET;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:3000";

if (!JWT_SECRET || JWT_SECRET.length < 16) {
  console.error(
    "Missing or weak JWT_SECRET environment variable (minimum 16 characters)."
  );
  process.exit(1);
}

const prisma = new PrismaClient();
const app = createApp({
  userRepo: new PrismaUserRepository(prisma),
  inquiryRepo: new PrismaInquiryRepository(prisma),
  jwtSecret: JWT_SECRET,
  corsOrigin: CORS_ORIGIN,
});

const server = app.listen(PORT, () => {
  console.log(`Coffee Ninja API listening on http://localhost:${PORT}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
