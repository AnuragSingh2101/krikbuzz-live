/**
 * Idempotent seed script for Krikbuzz Live (Prisma 7 + PostgreSQL adapter).
 *
 * Run from repo root: npm run seed
 * Safe to run repeatedly — skips records that already exist.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

// Load apps/server/.env if present, then fall back to the monorepo root .env.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is missing. Set it in .env or apps/server/.env before seeding.");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function hashPassword(password: string): Promise<string> {
  const saltRounds = process.env.NODE_ENV === "production" ? 12 : 10;
  return bcrypt.hash(password, saltRounds);
}

const DEMO_BALLS = [
  {
    seq: 1,
    innings: 1,
    overNumber: 1,
    ballNumber: 1,
    batter: "R. Sharma",
    bowler: "M. Starc",
    runs: 0,
    extras: 0,
    wickets: 0,
    eventType: "dot",
    commentary: "Good length on off stump, defended solidly back to the bowler.",
  },
  {
    seq: 2,
    innings: 1,
    overNumber: 1,
    ballNumber: 2,
    batter: "R. Sharma",
    bowler: "M. Starc",
    runs: 4,
    extras: 0,
    wickets: 0,
    eventType: "four",
    commentary: "Slightly full and wide — crunched through the covers for FOUR!",
  },
  {
    seq: 3,
    innings: 1,
    overNumber: 1,
    ballNumber: 3,
    batter: "R. Sharma",
    bowler: "M. Starc",
    runs: 1,
    extras: 0,
    wickets: 0,
    eventType: "single",
    commentary: "Tucked gently behind square leg for a quick single.",
  },
  {
    seq: 4,
    innings: 1,
    overNumber: 1,
    ballNumber: 4,
    batter: "V. Kohli",
    bowler: "M. Starc",
    runs: 0,
    extras: 0,
    wickets: 0,
    eventType: "dot",
    commentary: "Sharp movement back in, safely left alone outside off.",
  },
  {
    seq: 5,
    innings: 1,
    overNumber: 1,
    ballNumber: 5,
    batter: "V. Kohli",
    bowler: "M. Starc",
    runs: 6,
    extras: 0,
    wickets: 0,
    eventType: "six",
    commentary: "Short ball picked up early and launched over deep mid-wicket for SIX!",
  },
  {
    seq: 6,
    innings: 1,
    overNumber: 1,
    ballNumber: 6,
    batter: "V. Kohli",
    bowler: "M. Starc",
    runs: 1,
    extras: 0,
    wickets: 0,
    eventType: "single",
    commentary: "Pushed to mid-on to keep the strike. 12 off the opening over.",
  },
] as const;

async function main() {
  console.log("Running Krikbuzz Live seed script...");

  // 1. Ensure Demo Match exists
  const demoTitle = "IND vs AUS — Demo T20I";
  let demoMatch = await prisma.match.findFirst({
    where: { title: demoTitle },
  });

  if (!demoMatch) {
    demoMatch = await prisma.match.create({
      data: {
        title: demoTitle,
        teamA: "India",
        teamB: "Australia",
        status: "live",
        venue: "Wankhede Stadium, Mumbai",
        currentInnings: "1",
      },
    });
    console.log(`Created match: ${demoMatch.title}`);
  } else {
    console.log(`Match already exists, skipping: ${demoMatch.title}`);
  }
  console.log(`Demo match ID: ${demoMatch.id}`);

  // 2. Ensure sample balls and commentary exist for the demo match
  let createdBalls = 0;
  for (const ballData of DEMO_BALLS) {
    const existingBall = await prisma.ball.findUnique({
      where: {
        matchId_seq: {
          matchId: demoMatch.id,
          seq: ballData.seq,
        },
      },
    });

    if (!existingBall) {
      const ball = await prisma.ball.create({
        data: {
          matchId: demoMatch.id,
          seq: ballData.seq,
          innings: ballData.innings,
          overNumber: ballData.overNumber,
          ballNumber: ballData.ballNumber,
          batter: ballData.batter,
          bowler: ballData.bowler,
          runs: ballData.runs,
          extras: ballData.extras,
          wickets: ballData.wickets,
          eventType: ballData.eventType,
        },
      });

      await prisma.commentary.create({
        data: {
          matchId: demoMatch.id,
          ballId: ball.id,
          text: ballData.commentary,
        },
      });
      createdBalls++;
    }
  }
  console.log(
    createdBalls > 0
      ? `Created ${createdBalls} ball(s) with commentary for demo match.`
      : "Demo balls and commentary already exist, skipping."
  );

  // 3. Optionally create admin user only if credentials are provided via env
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (adminEmail && adminPassword) {
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          name: "Admin User",
          email: adminEmail.trim().toLowerCase(),
          passwordHash: await hashPassword(adminPassword),
          role: "ADMIN",
        },
      });
      console.log(`Created admin user: ${adminEmail}`);
    } else if (!existingAdmin.passwordHash.startsWith("$2")) {
      // Migrate legacy non-bcrypt hash so /api/auth/login (bcrypt.compare) works.
      await prisma.user.update({
        where: { id: existingAdmin.id },
        data: {
          passwordHash: await hashPassword(adminPassword),
          role: "ADMIN",
        },
      });
      console.log(`Updated admin password hash to bcrypt for: ${adminEmail}`);
    } else {
      console.log(`Admin user already exists, skipping: ${adminEmail}`);
    }
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping admin user creation.");
  }

  console.log("Seed script completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
