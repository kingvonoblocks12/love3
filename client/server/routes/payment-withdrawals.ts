// @ts-nocheck
import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";

const methodImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = "client/public/images/payment-methods";
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || ".png";
      cb(null, `method-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files allowed"));
    }
  },
});

const proofImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = "client/public/images/payment-proofs";
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || ".png";
      cb(null, `proof-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files allowed"));
    }
  },
});

export function registerPaymentWithdrawalRoutes(router: Router) {
  // Get withdrawal limits (public for agents)
  router.get("/withdrawal-settings", requireAuth, async (req, res) => {
    try {
      const info = await storage.getPlatformInfo();
      return res.json({
        minWithdrawalUsd: info?.minWithdrawalUsd || "0",
        minWithdrawalEgp: info?.minWithdrawalEgp || "0",
        customExchangeRate: info?.customExchangeRate || "",
        withdrawalWindowEnabled: info?.withdrawalWindowEnabled ?? false,
        withdrawalWindowDays: info?.withdrawalWindowDays || "",
        withdrawalWindowStartHour: info?.withdrawalWindowStartHour ?? 9,
        withdrawalWindowStartMinute: info?.withdrawalWindowStartMinute ?? 0,
        withdrawalWindowEndHour: info?.withdrawalWindowEndHour ?? 17,
        withdrawalWindowEndMinute: info?.withdrawalWindowEndMinute ?? 0,
      });
    } catch {
      res.status(500).json({ message: "Failed to get withdrawal settings" });
    }
  });

  // Update withdrawal limits (admin only)
  router.patch("/admin/withdrawal-settings", requireAdmin, async (req, res) => {
    try {
      const schema = z.object({
        minWithdrawalUsd: z.string().optional(),
        minWithdrawalEgp: z.string().optional(),
        customExchangeRate: z.string().optional().nullable(),
        withdrawalWindowEnabled: z.boolean().optional(),
        withdrawalWindowDays: z.string().optional(),
        withdrawalWindowStartHour: z.number().int().min(0).max(23).optional(),
        withdrawalWindowStartMinute: z.number().int().min(0).max(59).optional(),
        withdrawalWindowEndHour: z.number().int().min(0).max(23).optional(),
        withdrawalWindowEndMinute: z.number().int().min(0).max(59).optional(),
      });
      const data = schema.parse(req.body);
      const existing = await storage.getPlatformInfo();
      const updated = await storage.updatePlatformInfo({
        ...(existing || {}),
        minWithdrawalUsd: data.minWithdrawalUsd ?? existing?.minWithdrawalUsd ?? "0",
        minWithdrawalEgp: data.minWithdrawalEgp ?? existing?.minWithdrawalEgp ?? "0",
        customExchangeRate: data.customExchangeRate !== undefined ? (data.customExchangeRate || null) : (existing?.customExchangeRate ?? null),
        withdrawalWindowEnabled: data.withdrawalWindowEnabled ?? existing?.withdrawalWindowEnabled ?? false,
        withdrawalWindowDays: data.withdrawalWindowDays ?? existing?.withdrawalWindowDays ?? "",
        withdrawalWindowStartHour: data.withdrawalWindowStartHour ?? existing?.withdrawalWindowStartHour ?? 9,
        withdrawalWindowStartMinute: data.withdrawalWindowStartMinute ?? existing?.withdrawalWindowStartMinute ?? 0,
        withdrawalWindowEndHour: data.withdrawalWindowEndHour ?? existing?.withdrawalWindowEndHour ?? 17,
        withdrawalWindowEndMinute: data.withdrawalWindowEndMinute ?? existing?.withdrawalWindowEndMinute ?? 0,
      } as any);
      return res.json({
        minWithdrawalUsd: updated.minWithdrawalUsd,
        minWithdrawalEgp: updated.minWithdrawalEgp,
        customExchangeRate: updated.customExchangeRate || "",
        withdrawalWindowEnabled: updated.withdrawalWindowEnabled,
        withdrawalWindowDays: updated.withdrawalWindowDays,
        withdrawalWindowStartHour: updated.withdrawalWindowStartHour,
        withdrawalWindowStartMinute: updated.withdrawalWindowStartMinute,
        withdrawalWindowEndHour: updated.withdrawalWindowEndHour,
        withdrawalWindowEndMinute: updated.withdrawalWindowEndMinute,
      });
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to update withdrawal settings" });
    }
  });

  router.get("/payment-methods", requireAuth, async (req, res) => {
    try {
      const isAdminReq = req.session.userRole === "admin" || req.session.userRole === "tester";
      const methods = await storage.getPaymentMethods(!isAdminReq);
      return res.json(methods);
    } catch {
      res.status(500).json({ message: "Failed to get payment methods" });
    }
  });

  router.post("/admin/payment-methods", requireAdmin, methodImageUpload.single("image") as any, async (req: any, res) => {
    try {
      const schema = z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        accountPlaceholder: z.string().optional(),
        currency: z.string().optional(),
        sortOrder: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const imageUrl = req.file ? `/images/payment-methods/${req.file.filename}` : null;
      const method = await storage.createPaymentMethod({
        name: data.name,
        description: data.description,
        accountPlaceholder: data.accountPlaceholder,
        currency: data.currency || "USD",
        imageUrl: imageUrl || undefined,
        sortOrder: data.sortOrder ? parseInt(data.sortOrder) : 0,
      });
      return res.json(method);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to create payment method" });
    }
  });

  router.patch("/admin/payment-methods/:id", requireAdmin, methodImageUpload.single("image") as any, async (req: any, res) => {
    try {
      const { id } = req.params;
      const data: Record<string, unknown> = {};
      if (req.body.name) data.name = req.body.name;
      if (req.body.description !== undefined) data.description = req.body.description;
      if (req.body.accountPlaceholder !== undefined) data.accountPlaceholder = req.body.accountPlaceholder;
      if (req.body.currency) data.currency = req.body.currency;
      if (req.body.sortOrder !== undefined) data.sortOrder = parseInt(req.body.sortOrder);
      if (req.body.isActive !== undefined) data.isActive = req.body.isActive === "true" || req.body.isActive === true;
      if (req.file) data.imageUrl = `/images/payment-methods/${req.file.filename}`;
      const method = await storage.updatePaymentMethod(id, data);
      return res.json(method);
    } catch {
      res.status(500).json({ message: "Failed to update payment method" });
    }
  });

  router.delete("/admin/payment-methods/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deletePaymentMethod(req.params.id);
      return res.json({ success: true });
    } catch {
      res.status(500).json({ message: "Failed to delete payment method" });
    }
  });

  router.get("/payment-withdrawals", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const role = req.session.userRole;
      const status = req.query.status as string | undefined;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const isAdminReq = role === "admin" || role === "tester";
      const result = await storage.getPaymentWithdrawals({
        agentId: isAdminReq ? undefined : userId,
        status,
        limit,
        offset,
      });
      return res.json(result);
    } catch {
      res.status(500).json({ message: "Failed to get withdrawals" });
    }
  });

  router.post("/payment-withdrawals", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const role = req.session.userRole;
      if (role !== "agent") {
        return res.status(403).json({ message: "Only agents can request withdrawals" });
      }
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const schema = z.object({
        amountUsd: z.string().min(1),
        amountEgp: z.string().optional(),
        currency: z.enum(["USD", "EGP"]),
        exchangeRate: z.string().optional(),
        methodId: z.string().optional(),
        methodName: z.string().optional(),
        accountDetails: z.string().min(1),
      });
      const data = schema.parse(req.body);

      // Validate amount does not exceed available balance
      const [grossEarnings, totalWithdrawn] = await Promise.all([
        storage.getMonthlyPayout({ agentId: userId, includeAgentOwn: true }),
        storage.getTotalApprovedWithdrawals(userId),
      ]);
      const availableBalance = Math.max(0, grossEarnings - totalWithdrawn);
      const requestedUsd = parseFloat(data.amountUsd);
      if (requestedUsd <= 0) {
        return res.status(400).json({ message: "Amount must be greater than zero" });
      }
      if (requestedUsd > availableBalance + 0.10) {
        return res.status(400).json({
          message: `Requested amount ($${requestedUsd.toFixed(3)}) exceeds your available balance ($${availableBalance.toFixed(3)}). Please refresh the page and try again.`,
        });
      }

      // Check minimum withdrawal limit
      const platformSettings = await storage.getPlatformInfo();
      const minUsd = parseFloat(platformSettings?.minWithdrawalUsd || "0");
      const minEgp = parseFloat(platformSettings?.minWithdrawalEgp || "0");
      if (data.currency === "USD" && minUsd > 0 && requestedUsd < minUsd) {
        return res.status(400).json({
          message: `Minimum withdrawal is $${minUsd.toFixed(2)}. Your requested amount is below the minimum limit.`,
        });
      }
      const requestedEgp = parseFloat(data.amountEgp || "0");
      if (data.currency === "EGP" && minEgp > 0 && requestedEgp < minEgp) {
        return res.status(400).json({
          message: `Minimum withdrawal is EGP ${minEgp.toFixed(2)}. Your requested amount is below the minimum limit.`,
        });
      }

      const agentName = `${user.firstName} ${user.secondName}`.trim();

      const withdrawal = await storage.createPaymentWithdrawal({
        agentId: userId,
        agentName,
        amountUsd: data.amountUsd,
        amountEgp: data.amountEgp,
        currency: data.currency,
        exchangeRate: data.exchangeRate,
        methodId: data.methodId,
        methodName: data.methodName,
        accountDetails: data.accountDetails,
      });
      return res.json(withdrawal);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to create withdrawal" });
    }
  });

  router.patch("/payment-withdrawals/:id/review", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const adminId = req.session.userId!;
      const schema = z.object({
        status: z.enum(["approved", "rejected"]),
        adminNote: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const withdrawal = await storage.getPaymentWithdrawal(id);
      if (!withdrawal) return res.status(404).json({ message: "Withdrawal not found" });
      if (withdrawal.status !== "pending") return res.status(400).json({ message: "Already processed" });

      const updated = await storage.updatePaymentWithdrawal(id, {
        status: data.status,
        adminNote: data.adminNote || null,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      });
      return res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to review withdrawal" });
    }
  });

  router.post("/payment-withdrawals/:id/proof", requireAdmin, proofImageUpload.single("proof") as any, async (req: any, res) => {
    try {
      const { id } = req.params;
      if (!req.file) return res.status(400).json({ message: "No file uploaded" });
      const proofImageUrl = `/images/payment-proofs/${req.file.filename}`;
      const updated = await storage.updatePaymentWithdrawal(id, { proofImageUrl });
      return res.json(updated);
    } catch {
      res.status(500).json({ message: "Failed to upload proof" });
    }
  });
}
