import jwt from "jsonwebtoken";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../env";
import { type Request, type Response, type NextFunction } from "express";

const prisma = new PrismaClient();

export interface AuthenticatedUser {
  id: string;
  name: string | null;
  email: string;
  role: "FAN" | "ADMIN";
}

/**
 * Reads the Authorization header, verifies the JWT,
 * and attaches the authenticated user to `req.user`.
 * Returns HTTP 401 if missing/invalid.
 */
export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid token" });
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "Missing token" });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as {
      userId: string;
      role: string;
    };

    // Load user from database
    prisma.user
      .findUnique({
        where: { id: decoded.userId },
        select: { id: true, name: true, email: true, role: true },
      })
      .then((user) => {
        if (!user) {
          res.status(401).json({ error: "User not found" });
          return;
        }

        req.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        } as AuthenticatedUser;

        next();
      })
      .catch(() => {
        res.status(401).json({ error: "Invalid or expired token" });
      });
  } catch (error) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * Middleware that requires the user to have a specific role.
 * Unauthenticated requests return 401.
 * Authenticated users with insufficient permissions return 403.
 *
 * @param requiredRole - The required role (e.g. "ADMIN")
 */
export function requireRole(
  requiredRole: "FAN" | "ADMIN"
): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    // First, ensure user is authenticated
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (req.user.role !== requiredRole) {
      res.status(403).json({
        error: "Insufficient permissions",
        required: requiredRole,
        has: req.user.role,
      });
      return;
    }

    next();
  };
}