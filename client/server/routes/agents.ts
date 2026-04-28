import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdminOrSubAdmin } from "../middleware/auth";
import { insertAgentNumberRequestSchema } from "@shared/schema";

export function registerAgentRoutes(router: Router) {
  router.get("/admin/agent-requests", requireAdminOrSubAdmin, async (req, res) => {
    const requests = await storage.getAgentNumberRequests();
    return res.json(requests);
  });

  router.get("/agent-requests", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
    const requests = await storage.getAgentNumberRequestsByUser(sessionUserId);
    return res.json(requests);
  });

  router.post("/agent-requests", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
    const data = insertAgentNumberRequestSchema.parse({ ...req.body, userId: sessionUserId });
    const request = await storage.createAgentNumberRequest(data);
    return res.json(request);
  });

  router.patch("/admin/agent-requests/:id", requireAdminOrSubAdmin, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });

    const { status } = req.body;
    const updated = await storage.updateAgentNumberRequestStatus(req.params.id as string, status, sessionUserId);

    if (status === "approved" && updated.rangeId && updated.userId && updated.quantity) {
      const rangeNumbers = await storage.getSmsNumbersByRange(updated.rangeId);
      const unassigned = rangeNumbers.filter(n => !n.userId);

      if (unassigned.length === 0) {
        return res.json({ ...updated, assignedCount: 0, warning: "No available numbers in this range" });
      }

      const range = await storage.getSmsRange(updated.rangeId);
      const agentPayout = range?.agentPayout || range?.payout || "0.00";

      const toAssign = unassigned.slice(0, updated.quantity);
      let assignedCount = 0;
      for (const num of toAssign) {
        await storage.updateSmsNumber(num.id, { userId: updated.userId, agentPayout });
        assignedCount++;
      }

      const warning = assignedCount < updated.quantity
        ? `Only ${assignedCount} of ${updated.quantity} numbers were available`
        : undefined;
      return res.json({ ...updated, assignedCount, warning });
    }

    return res.json(updated);
  });

  router.post("/verify-agent-code", requireAuth, async (req, res) => {
    const { username, uniqueCode } = req.body;
    if (!username || !uniqueCode) {
      return res.status(400).json({ message: "Username and unique code are required" });
    }

    const user = await storage.getUserByUniqueCode(uniqueCode);
    if (!user) return res.status(404).json({ message: "Invalid code" });

    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const codeGeneratedAt = user.uniqueCodeGeneratedAt ? new Date(user.uniqueCodeGeneratedAt) : null;

    if (codeGeneratedAt && codeGeneratedAt < oneWeekAgo) {
      return res.status(400).json({
        message: "Code has expired. Please log in to your account to get a new code.",
        expired: true,
      });
    }

    if (user.username !== username && user.email !== username) {
      return res.status(400).json({ message: "Username does not match" });
    }

    return res.json({
      valid: true,
      userId: user.id,
      name: `${user.firstName} ${user.secondName}`,
      usdBalance: user.usdBalance,
      eurBalance: user.eurBalance,
      gbpBalance: user.gbpBalance,
    });
  });
}
