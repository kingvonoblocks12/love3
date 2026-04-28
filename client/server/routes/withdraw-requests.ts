// @ts-nocheck
import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { z } from "zod";

export function registerWithdrawRequestRoutes(router: Router) {
  router.post("/withdraw-requests", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      if (!user || user.role !== "agent") {
        return res.status(403).json({ message: "Only agents can create withdraw requests" });
      }

      const schema = z.object({
        numberId: z.string().min(1),
        clientId: z.string().min(1),
        reason: z.string().optional(),
      });
      const data = schema.parse(req.body);

      const smsNumber = await storage.getSmsNumber(data.numberId);
      if (!smsNumber) {
        return res.status(404).json({ message: "Number not found" });
      }

      if (smsNumber.userId !== userId) {
        return res.status(403).json({ message: "You can only withdraw numbers assigned to you" });
      }

      if (smsNumber.clientId !== data.clientId) {
        return res.status(400).json({ message: "Client does not match the number's current assignment" });
      }

      let clientName: string | null = null;
      const allClients = await storage.getClients();
      const client = allClients.find(c => c.id === data.clientId);
      if (client) {
        clientName = client.name || client.username;
      }

      const request = await storage.createWithdrawRequest({
        numberId: data.numberId,
        numberText: smsNumber.number,
        agentId: userId,
        clientId: data.clientId,
        clientName,
        reason: data.reason || null,
      });

      try {
        await storage.createAuditLog({
          actorUserId: userId,
          actorUsername: user.username || `${user.firstName} ${user.secondName}`,
          action: "CREATE_WITHDRAW_REQUEST",
          entityType: "withdraw_request",
          entityId: request.id,
          status: "success",
          ipAddress: req.ip || null,
          details: `Agent requested withdrawal of number ${smsNumber.number} from client ${clientName || data.clientId}`,
        });
      } catch (auditErr) {
        console.error("[audit] Failed to log withdraw request creation:", auditErr);
      }

      return res.json(request);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create withdraw request" });
    }
  });

  router.get("/withdraw-requests", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const status = req.query.status as string | undefined;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      if (user.role === "admin" || user.role === "tester") {
        const result = await storage.getWithdrawRequests({ status, limit, offset });
        return res.json(result);
      } else if (user.role === "agent") {
        const result = await storage.getWithdrawRequests({ agentId: userId, status, limit, offset });
        return res.json(result);
      } else {
        res.json({ requests: [], total: 0 });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to get withdraw requests" });
    }
  });

  router.patch("/withdraw-requests/:id", requireAdmin, async (req, res) => {
    try {
      const sessionUserId = req.session.userId as string;
      const adminUser = await storage.getUser(sessionUserId);
      if (!adminUser) return res.status(401).json({ message: "Unauthorized" });

      const updateSchema = z.object({
        status: z.enum(["approved", "rejected"]),
        reason: z.string().optional(),
      });
      const data = updateSchema.parse(req.body);

      const requestId = req.params.id as string;
      const request = await storage.getWithdrawRequest(requestId);
      if (!request) {
        return res.status(404).json({ message: "Request not found" });
      }
      if (request.status !== "pending") {
        return res.status(400).json({ message: "Request already processed" });
      }

      const updated = await storage.updateWithdrawRequestStatus(requestId, data.status, sessionUserId);

      if (data.status === "approved" && request.numberId && request.clientId) {
        try {
          const smsNumber = await storage.getSmsNumber(request.numberId);
          if (smsNumber) {
            await storage.updateSmsNumber(smsNumber.id, { clientId: null, userId: request.agentId });
            const assignments = await storage.getNumberAssignmentsByUser(request.clientId);
            for (const a of assignments) {
              if (!a.removedAt && a.number === smsNumber.number) {
                const { numberAssignmentHistory: nah } = await import("@shared/schema");
                const { eq: eqFn } = await import("drizzle-orm");
                const { db: dbInst } = await import("../db");
                await dbInst.update(nah).set({ removedAt: new Date() }).where(eqFn(nah.id, a.id));
              }
            }
            await storage.recordNumberAssignment(
              request.agentId,
              smsNumber.number,
              smsNumber.rangeId || undefined,
              smsNumber.payout || "0.00",
            );
          }
        } catch (assignErr) {
          console.error("[withdraw] Assignment error:", assignErr);
        }
      }

      try {
        await storage.createAuditLog({
          actorUserId: sessionUserId,
          actorUsername: adminUser.username || `${adminUser.firstName} ${adminUser.secondName}`,
          action: data.status === "approved" ? "APPROVE_WITHDRAW_REQUEST" : "REJECT_WITHDRAW_REQUEST",
          entityType: "withdraw_request",
          entityId: request.id,
          status: "success",
          ipAddress: req.ip || null,
          details: `Admin ${data.status} withdraw request for number ${request.numberText || request.numberId}`,
        });
      } catch {}

      return res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update withdraw request" });
    }
  });

  router.post("/admin/backfill-ownership", requireAdmin, async (req, res) => {
    try {
      const count = await storage.backfillMessageOwnership();
      return res.json({ success: true, backfilledCount: count });
    } catch (error) {
      res.status(500).json({ message: "Failed to backfill ownership" });
    }
  });

  router.get("/audit-logs", requireAdmin, async (req, res) => {
    try {
      const entityType = req.query.entityType as string | undefined;
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const result = await storage.getAuditLogs({ entityType, limit, offset });
      return res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to get audit logs" });
    }
  });
}
