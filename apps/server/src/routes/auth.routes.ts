import { type Request, type Response, Router } from "express";
import { z } from "zod";
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { type RequestWithUser } from "../middleware/auth.middleware.js";
import { InMemoryRateLimiter } from "../middleware/rate-limit.middleware.js";

const router = Router();
const authLimiter = new InMemoryRateLimiter({ max: 10, windowMs: 60_000 });

const signupSchema = z.object({
  name: z.string().min(1),
  email: z
    .string()
    .email()
    .trim()
    .transform((val) => val.toLowerCase()),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z
    .string()
    .email()
    .trim()
    .transform((val) => val.toLowerCase()),
  password: z.string().min(1),
});

const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = env.NODE_ENV === "production" ? 12 : 10;
  return bcrypt.hash(password, saltRounds);
};

const generateToken = (userId: string, role: string): string => {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign({ userId, role }, env.JWT_SECRET, options);
};

router.post("/signup", async (req: Request, res: Response) => {
  const ip = req.ip || "unknown";
  const rl = authLimiter.check(`signup:${ip}`);
  if (!rl.allowed) {
    return res.status(429).json({ error: "Too many signup attempts. Please try again later." });
  }
  const result = signupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid input",
      details: result.error.format(),
    });
  }

  const { name, email, password } = result.data;

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    return res.status(409).json({
      error: "Email already exists",
    });
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "FAN",
    },
  });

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

router.post("/login", async (req: Request, res: Response) => {
  const ip = req.ip || "unknown";
  const rl = authLimiter.check(`login:${ip}`);
  if (!rl.allowed) {
    return res.status(429).json({ error: "Too many login attempts. Please try again later." });
  }
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid input",
      details: result.error.format(),
    });
  }

  const { email, password } = result.data;

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return res.status(401).json({
      error: "Invalid credentials",
    });
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);

  if (!passwordValid) {
    return res.status(401).json({
      error: "Invalid credentials",
    });
  }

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
