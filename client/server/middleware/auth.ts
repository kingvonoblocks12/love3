import type { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

declare global {
  namespace Express {
    interface Request {
      tokenUser?: typeof users.$inferSelect;
      currentUser?: typeof users.$inferSelect;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  return next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ message: "User not found" });
  }
  // ✅ Restricted to admin role only
  if (user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  if (req.session.userRole !== user.role) {
    req.session.userRole = user.role;
  }
  req.currentUser = user;
  return next();
}

export async function requireAdminOrSubAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ message: "User not found" });
  }
  // ✅ Restricted to admin or sub_admin (removed tester from admin privileges)
  if (user.role !== "admin" && user.role !== "sub_admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  req.currentUser = user;
  return next();
}

export async function requireAuthOrApiToken(req: Request, res: Response, next: NextFunction) {
  const apiToken = req.headers["x-api-token"] as string;
  if (apiToken) {
    if (apiToken.length < 8) {
      return res.status(401).json({ message: "Invalid API token" });
    }
    const [user] = await db.select().from(users).where(eq(users.uniqueCode, apiToken));
    if (user) {
      req.tokenUser = user;
      return next();
    }
    return res.status(401).json({ message: "Invalid API token" });
  }
  if (req.session?.userId) {
    return next();
  }
  return res.status(401).json({ message: "Authentication required" });
}

export function getEffectiveAdminId(user: typeof users.$inferSelect): string {
  if (user.role === "sub_admin" && user.createdBy) {
    return user.createdBy;
  }
  return user.id;
}
