import express, { Request, Response, Router } from "express";
import { z } from "zod";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { PrismaClient } from "../generated/prisma";
import { env } from "../env";
import { type RequestWithUser } from "../middleware/auth";

const router = Router();
const prisma = new PrismaClient();

// ============================================================
// Zod validation schemas
// ============================================================

const signupSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().trim().transform((val) => val.toLowerCase()),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email().trim().transform((val) => val.toLowerCase()),
  password: z.string().min(1),
});

// ============================================================
// Helper: hash password
// ============================================================

const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = Number(env.NODE_ENV === "production" ? 12 : 10);
  return bcrypt.hash(password, saltRounds);
};

// ============================================================
// Helper: generate JWT
// ============================================================

const generateToken = (userId: string, role: string): string => {
  return jwt.sign({ userId, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
};

// ============================================================
// POST /api/auth/signup
// ============================================================

router.post("/signup", async (req: Request, res: Response) => {
  const result = signupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid input",
      details: result.error.format(),
    });
  }

  const { name, email, password } = result.data;

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    return res.status(409).json({
      error: "Email already exists",
    });
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Create user with role FAN (never ADMIN via signup)
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "FAN",
    },
  });

  // Generate token (exclude passwordHash)
  const token = generateToken(user.id, user.role);

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// ============================================================
// POST /api/auth/login
// ============================================================

router.post("/login", async (req: Request, res: Response) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid input",
      details: result.error.format(),
    });
  }

  const { email, password } = result.data;

  // Find user by normalized email
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    // Do not disclose whether email exists; return generic error
    return res.status(401).json({
      error: "Invalid credentials",
    });
  }

  // Verify password
  const passwordValid = await bcrypt.compare(password, user.passwordHash);

  if (!passwordValid) {
    return res.status(401).json({
      error: "Invalid credentials",
    });
  }

  // Generate token
  const token = generateToken(user.id, user.role);

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// ============================================================
// GET /api/auth/me
// ============================================================

router.get("/me", async (req: RequestWithUser, res: Response) => {
  const { user } = req;

  if (!user) {
    return res.status(401).json({
      error: "Unauthorized",
    });
  }

  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

export default router;