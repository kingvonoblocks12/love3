import { Router } from "express";
import { requireAdmin } from "../middleware/auth";
import { storage } from "../storage";
import { db } from "../db";
import {
  users, messages, phoneNumbers, creditRequests, paymentMethods,
  withdrawLogs, numberRequests, agentNumberRequests, countries,
  smsRanges, loginHistory, failedLoginLogs, numberAssignmentHistory, clients,
  archivedAccounts
} from "@shared/schema";
import { eq, sql, desc, ilike, or, and, gte, lte, count } from "drizzle-orm";
import { z } from "zod";

const userUpdateSchema = z.object({
  firstName: z.string().min(1).optional(),
  secondName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  username: z.string().min(1).optional(),
  role: z.enum(["admin", "agent", "user", "client", "tester", "sub_admin"]).optional(),
  isActive: z.boolean().optional(),
  usdBalance: z.string().optional(),
  eurBalance: z.string().optional(),
  contact: z.string().optional(),
  companyName: z.string().optional(),
  country: z.string().optional(),
  address: z.string().optional(),
  skypeId: z.string().optional(),
  scrubPercent: z.number().int().min(0).max(100).optional(),
}).strict();

const creditRequestUpdateSchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  amount: z.string().optional(),
  notes: z.string().optional(),
  currency: z.string().optional(),
}).strict();

const numberRequestUpdateSchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  quantity: z.number().int().positive().optional(),
}).strict();

async function backfillArchivedAccounts() {
  try {
    const existing = await db.select({ id: archivedAccounts.originalUserId }).from(archivedAccounts);
    const archivedIds = new Set(existing.map(r => r.id));
    const allUsers = await db.select().from(users);
    const missing = allUsers.filter(u => !archivedIds.has(u.id));
    if (missing.length > 0) {
      await db.insert(archivedAccounts).values(
        missing.map(u => ({
          originalUserId: u.id,
          username: u.username,
          firstName: u.firstName || "",
          secondName: u.secondName || "",
          email: u.email || "",
          role: u.role,
          createdBy: u.createdBy,
          contact: u.contact,
          skypeId: u.skypeId,
          companyName: u.companyName,
          address: u.address,
          country: u.country,
          isActive: u.isActive,
          originalCreatedAt: u.createdAt,
        }))
      );
      console.log(`[DataCenter] Backfilled ${missing.length} accounts to archive`);
    }
  } catch (err) {
    console.error("[DataCenter] Backfill error:", err as any);
  }
}

export function registerDataCenterRoutes(router: Router) {
  setTimeout(() => backfillArchivedAccounts(), 15000);

  // ========== USERS ==========

  router.get("/users", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const role = req.query.role as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(users.username, `%${search}%`),
            ilike(users.email, `%${search}%`),
            ilike(users.firstName, `%${search}%`),
            ilike(users.secondName, `%${search}%`)
          )
        );
      }
      if (role) {
        conditions.push(eq(users.role, role as any));
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(users).where(where as any);
      const data = await db.select().from(users).where(where as any).orderBy(desc(users.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  router.get("/users/:id", requireAdmin, async (req, res) => {
    try {
      const id = req.params.id as string;
      const user = await storage.getUser(id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const [phoneCount] = await db.select({ count: sql<number>`count(*)::int` }).from(phoneNumbers).where(eq(phoneNumbers.userId, id as any));
      const [msgCount] = await db.select({ count: sql<number>`count(*)::int` }).from(messages).where(eq(messages.userId, id as any));
      const userCreditRequests = await db.select().from(creditRequests).where(eq(creditRequests.userId, id as any));

      return res.json({
        ...user,
        phoneNumbersCount: phoneCount.count,
        messagesCount: msgCount.count,
        creditRequests: userCreditRequests,
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  router.put("/users/:id", requireAdmin, async (req, res) => {
    try {
      const updateData = userUpdateSchema.parse(req.body);
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }
      const result = await db.update(users).set(updateData).where(eq(users.id, req.params.id as string)).returning();
      if (result.length === 0) {
        return res.status(404).json({ message: "User not found" });
      }
      return res.json(result[0]);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update user" });
    }
  });

  router.delete("/users/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteUser(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to delete user" });
    }
  });

  // ========== MESSAGES ==========

  router.get("/messages", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const userId = req.query.userId as string;
      const from = req.query.from as string;
      const to = req.query.to as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(messages.number, `%${search}%`),
            ilike(messages.cllr, `%${search}%`),
            ilike(messages.content, `%${search}%`),
            ilike(messages.country, `%${search}%`)
          )
        );
      }
      if (userId) {
        conditions.push(eq(messages.userId, userId as any));
      }
      if (from) {
        conditions.push(gte(messages.time, new Date(from)));
      }
      if (to) {
        conditions.push(lte(messages.time, new Date(to)));
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(messages).where(where as any);
      const data = await db.select().from(messages).where(where as any).orderBy(desc(messages.time)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  router.delete("/messages/:id", requireAdmin, async (req, res) => {
    try {
      const [msg] = await db.select().from(messages).where(eq(messages.id, req.params.id as string));
      if (msg?.isTestPanel) {
        return res.status(403).json({ message: "Test Panel messages cannot be deleted" });
      }
      await db.delete(messages).where(eq(messages.id, req.params.id as string));
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // ========== PHONE NUMBERS ==========

  router.get("/phone-numbers", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const userId = req.query.userId as string;
      const isActive = req.query.isActive as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(ilike(phoneNumbers.number, `%${search}%`));
      }
      if (userId) {
        conditions.push(eq(phoneNumbers.userId, userId as any));
      }
      if (isActive !== undefined && isActive !== "") {
        conditions.push(eq(phoneNumbers.isActive, isActive === "true"));
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(phoneNumbers).where(where as any);
      const data = await db.select({
        id: phoneNumbers.id,
        number: phoneNumbers.number,
        countryId: phoneNumbers.countryId,
        isActive: phoneNumbers.isActive,
        userId: phoneNumbers.userId,
        clientId: phoneNumbers.clientId,
        payout: phoneNumbers.payout,
        createdAt: phoneNumbers.createdAt,
        username: users.username,
      }).from(phoneNumbers)
        .leftJoin(users, eq(phoneNumbers.userId, users.id))
        .where(where as any)
        .orderBy(desc(phoneNumbers.createdAt))
        .limit(limit)
        .offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch phone numbers" });
    }
  });

  router.delete("/phone-numbers/:id", requireAdmin, async (req, res) => {
    try {
      await db.delete(phoneNumbers).where(eq(phoneNumbers.id, req.params.id as string));
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete phone number" });
    }
  });

  // ========== CREDIT REQUESTS ==========

  router.get("/credit-requests", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const status = req.query.status as string;
      const userId = req.query.userId as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(creditRequests.amount, `%${search}%`),
            ilike(creditRequests.currency, `%${search}%`)
          )
        );
      }
      if (status) {
        conditions.push(eq(creditRequests.status, status as any));
      }
      if (userId) {
        conditions.push(eq(creditRequests.userId, userId as any));
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(creditRequests).where(where as any);
      const data = await db.select().from(creditRequests).where(where as any).orderBy(desc(creditRequests.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch credit requests" });
    }
  });

  router.put("/credit-requests/:id", requireAdmin, async (req, res) => {
    try {
      const updateData = creditRequestUpdateSchema.parse(req.body);
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }
      const result = await db.update(creditRequests).set(updateData).where(eq(creditRequests.id, req.params.id as string)).returning();
      if (result.length === 0) {
        return res.status(404).json({ message: "Credit request not found" });
      }
      return res.json(result[0]);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update credit request" });
    }
  });

  router.get("/payment-methods", requireAdmin, async (req, res) => {
    try {
      const data = await db.select().from(paymentMethods).orderBy(desc(paymentMethods.createdAt));
      return res.json(data);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch payment methods" });
    }
  });

  router.get("/withdraw-logs", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(withdrawLogs);
      const data = await db.select().from(withdrawLogs).orderBy(desc(withdrawLogs.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch withdraw logs" });
    }
  });

  // ========== NUMBER REQUESTS ==========

  router.get("/number-requests", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(numberRequests.siteUrl, `%${search}%`),
            ilike(numberRequests.status, `%${search}%`)
          )
        );
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(numberRequests).where(where as any);
      const data = await db.select().from(numberRequests).where(where as any).orderBy(desc(numberRequests.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch number requests" });
    }
  });

  router.put("/number-requests/:id", requireAdmin, async (req, res) => {
    try {
      const updateData = numberRequestUpdateSchema.parse(req.body);
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }
      const result = await db.update(numberRequests).set(updateData).where(eq(numberRequests.id, req.params.id as string)).returning();
      if (result.length === 0) {
        return res.status(404).json({ message: "Number request not found" });
      }
      return res.json(result[0]);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update number request" });
    }
  });

  router.get("/agent-number-requests", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(agentNumberRequests);
      const data = await db.select().from(agentNumberRequests).orderBy(desc(agentNumberRequests.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch agent number requests" });
    }
  });

  // ========== COUNTRIES & SMS RANGES ==========

  router.get("/countries", requireAdmin, async (req, res) => {
    try {
      const data = await db.select().from(countries);
      return res.json(data);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch countries" });
    }
  });

  router.get("/sms-ranges", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(smsRanges.name, `%${search}%`),
            ilike(smsRanges.provider, `%${search}%`),
            ilike(smsRanges.prefix, `%${search}%`)
          )
        );
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(smsRanges).where(where as any);
      const data = await db.select().from(smsRanges).where(where as any).orderBy(desc(smsRanges.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch SMS ranges" });
    }
  });

  // ========== LOGIN HISTORY ==========

  router.get("/login-history", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const from = req.query.from as string;
      const to = req.query.to as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(loginHistory.username, `%${search}%`),
            ilike(loginHistory.ipAddress, `%${search}%`)
          )
        );
      }
      if (from) {
        conditions.push(gte(loginHistory.createdAt, new Date(from)));
      }
      if (to) {
        conditions.push(lte(loginHistory.createdAt, new Date(to)));
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(loginHistory).where(where as any);
      const data = await db.select().from(loginHistory).where(where as any).orderBy(desc(loginHistory.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch login history" });
    }
  });

  router.get("/failed-logins", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(failedLoginLogs.usernameAttempted, `%${search}%`),
            ilike(failedLoginLogs.ipAddress, `%${search}%`)
          )
        );
      }
      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(failedLoginLogs).where(where as any);
      const data = await db.select().from(failedLoginLogs).where(where as any).orderBy(desc(failedLoginLogs.createdAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch failed login logs" });
    }
  });

  // ========== ASSIGNMENT HISTORY ==========

  router.get("/assignment-history", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;

      const conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(numberAssignmentHistory.number, `%${search}%`),
            ilike(numberAssignmentHistory.userId, `%${search}%`)
          )
        );
      }

      const where = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: sql<number>`count(*)::int` }).from(numberAssignmentHistory).where(where as any);
      const data = await db.select().from(numberAssignmentHistory).where(where as any).orderBy(desc(numberAssignmentHistory.assignedAt)).limit(limit).offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(totalResult.count / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch assignment history" });
    }
  });

  // ========== OVERVIEW STATS ==========

  router.get("/stats", requireAdmin, async (req, res) => {
    try {
      const [totalUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
      const [totalMessages] = await db.select({ count: sql<number>`count(*)::int` }).from(messages);
      const [totalPhoneNumbers] = await db.select({ count: sql<number>`count(*)::int` }).from(phoneNumbers);
      const [totalCreditRequests] = await db.select({ count: sql<number>`count(*)::int` }).from(creditRequests);
      const [totalCountries] = await db.select({ count: sql<number>`count(*)::int` }).from(countries);
      const [totalSmsRanges] = await db.select({ count: sql<number>`count(*)::int` }).from(smsRanges);
      const [activeUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users).where(sql`${users.role} != 'admin'`);
      const [totalAgents] = await db.select({ count: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "agent"));
      const [totalClients] = await db.select({ count: sql<number>`count(*)::int` }).from(clients);

      const [totalArchived] = await db.select({ count: count() }).from(archivedAccounts);

      return res.json({
        totalUsers: totalUsers.count,
        totalMessages: totalMessages.count,
        totalPhoneNumbers: totalPhoneNumbers.count,
        totalCreditRequests: totalCreditRequests.count,
        totalCountries: totalCountries.count,
        totalSmsRanges: totalSmsRanges.count,
        activeUsers: activeUsers.count,
        totalAgents: totalAgents.count,
        totalClients: totalClients.count,
        totalArchivedAccounts: totalArchived.count,
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // ========== ARCHIVED ACCOUNTS (read-only, never delete) ==========

  router.get("/archived-accounts", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      const search = req.query.search as string;
      const role = req.query.role as string;

      let conditions: unknown[] = [];
      if (search) {
        conditions.push(
          or(
            ilike(archivedAccounts.username, `%${search}%`),
            ilike(archivedAccounts.firstName, `%${search}%`),
            ilike(archivedAccounts.secondName, `%${search}%`),
            ilike(archivedAccounts.email, `%${search}%`),
            ilike(archivedAccounts.companyName, `%${search}%`)
          )
        );
      }
      if (role) {
        conditions.push(eq(archivedAccounts.role, role as any));
      }

      const whereClause = conditions.length > 0 ? and(...(conditions as any)) : undefined;

      const [totalResult] = await db.select({ count: count() }).from(archivedAccounts).where(whereClause);
      const data = await db.select().from(archivedAccounts)
        .where(whereClause)
        .orderBy(desc(archivedAccounts.archivedAt))
        .limit(limit)
        .offset(offset);

      return res.json({
        data,
        total: totalResult.count,
        page,
        totalPages: Math.ceil(Number(totalResult.count) / limit),
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch archived accounts" });
    }
  });
}
