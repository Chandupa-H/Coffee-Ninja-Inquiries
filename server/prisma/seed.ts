import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, InquiryStatus, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const staffPasswordHash = await bcrypt.hash("Staff123!", 10);
  const managerPasswordHash = await bcrypt.hash("Manager123!", 10);

  const maya = await prisma.user.upsert({
    where: { email: "maya@coffeeninja.local" },
    update: {},
    create: {
      email: "maya@coffeeninja.local",
      name: "Maya Perera",
      passwordHash: staffPasswordHash,
      role: UserRole.STAFF,
    },
  });

  const devon = await prisma.user.upsert({
    where: { email: "devon@coffeeninja.local" },
    update: {},
    create: {
      email: "devon@coffeeninja.local",
      name: "Devon Silva",
      passwordHash: staffPasswordHash,
      role: UserRole.STAFF,
    },
  });

  const nisha = await prisma.user.upsert({
    where: { email: "nisha@coffeeninja.local" },
    update: {},
    create: {
      email: "nisha@coffeeninja.local",
      name: "Nisha Fernando",
      passwordHash: managerPasswordHash,
      role: UserRole.MANAGER,
    },
  });

  const existingCount = await prisma.inquiry.count();
  if (existingCount === 0) {
    await prisma.inquiry.createMany({
      data: [
        {
          customerName: "Amina Jayasinghe",
          customerContact: "amina.j@example.com",
          subject: "Wholesale espresso bean pricing",
          description:
            "Requested monthly wholesale rates for 25kg medium roast espresso beans delivered to Colombo 03.",
          status: InquiryStatus.NEW,
          createdById: maya.id,
        },
        {
          customerName: "Kasun Wijeratne",
          customerContact: "+94 77 451 2290",
          subject: "Delayed grinder replacement part",
          description:
            "Burr set ordered last Tuesday has not arrived. Needs tracking update before Friday rush.",
          status: InquiryStatus.IN_PROGRESS,
          createdById: maya.id,
        },
        {
          customerName: "Harini De Alwis",
          customerContact: "harini@ateliercafe.lk",
          subject: "Catering quote for 60 guests",
          description:
            "Mobile espresso bar requested for a morning launch event on the 18th. Quote sent and confirmed.",
          status: InquiryStatus.RESOLVED,
          createdById: maya.id,
        },
        {
          customerName: "Rohan Mendis",
          customerContact: "rohan.mendis@example.com",
          subject: "Machine descaling service booking",
          description:
            "Two-group commercial espresso machine showing low steam pressure; requested technician visit.",
          status: InquiryStatus.NEW,
          createdById: devon.id,
        },
        {
          customerName: "Tharushi Bandara",
          customerContact: "+94 71 882 1044",
          subject: "Subscription pause for December",
          description:
            "Wants to pause bi-weekly single-origin deliveries until January 5th.",
          status: InquiryStatus.IN_PROGRESS,
          createdById: devon.id,
        },
      ],
    });
  }

  console.log("Seeded users:", {
    staff1: maya.email,
    staff2: devon.email,
    manager: nisha.email,
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
