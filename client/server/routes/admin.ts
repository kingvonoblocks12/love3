import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { insertNumberRequestSchema, insertActivationCodeSchema } from "@shared/schema";
import { z } from "zod";
import { getUsdToEgpRate, convertUsdToEgp } from "../exchange-rate";

export function registerAdminRoutes(router: Router) {
  router.get("/number-requests", requireAuth, async (req, res) => {
    res.json(await storage.getNumberRequests(req.session.userId));
  });

  router.get("/admin/number-requests", requireAdmin, async (_req, res) => {
    res.json(await storage.getAllNumberRequests());
  });

  router.post("/number-requests", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
    const data = insertNumberRequestSchema.parse({ ...req.body, userId: sessionUserId });
    return res.json(await storage.createNumberRequest(data));
  });

  router.patch("/admin/number-requests/:id", requireAdmin, async (req, res) => {
    const { status } = req.body;
    const updated = await storage.updateNumberRequestStatus(req.params.id as string, status);

    if (status === "approved" && updated.userId && updated.countryId) {
      const availableNumbers = await storage.getPhoneNumbersByCountry(updated.countryId);
      const toAssign = availableNumbers.filter(n => !n.userId).slice(0, updated.quantity);
      await storage.assignPhoneNumbersToUser(toAssign.map(n => n.id), updated.userId);
      await storage.updateCountryNumberCount(updated.countryId);
      for (const num of toAssign) {
        await storage.recordNumberAssignment(updated.userId, num.number, undefined, num.payout || "0.00", false);
      }
    }

    return res.json(updated);
  });

  router.get("/admin/activation-codes", requireAdmin, async (req, res) => {
    res.json(await storage.getActivationCodes(req.query.search as string | undefined));
  });

  router.post("/admin/activation-codes", requireAdmin, async (req, res) => {
    const { adminId, ...codeData } = req.body;
    const data = insertActivationCodeSchema.parse(codeData);
    return res.json(await storage.createActivationCode(data));
  });

  router.get("/admin/api-keys", requireAdmin, async (_req, res) => {
    res.json(await storage.getApiKeys());
  });

  router.post("/admin/api-keys", requireAdmin, async (req, res) => {
    const { name, userId } = req.body;
    return res.json(await storage.createApiKey(userId || req.session.userId!, name));
  });

  router.post("/admin/api-keys/:id/revoke", requireAdmin, async (req, res) => {
    await storage.revokeApiKey(req.params.id as string);
    return res.json({ message: "API key revoked" });
  });

  router.get("/admin/settings-summary", requireAdmin, async (_req, res) => {
    const allUsers = await storage.getUsers();
    const agents = allUsers.filter(u => u.role === "user");
    const admins = allUsers.filter(u => u.role === "admin");

    let totalAgentUsd = 0, totalAgentEgp = 0;
    agents.forEach(a => {
      totalAgentUsd += parseFloat(a.usdBalance || "0");
      totalAgentEgp += parseFloat(a.egpBalance || "0");
    });

    const allMessages = await storage.getMessages();
    let totalPayoutUsd = 0, totalPayoutEgp = 0, totalClientPayoutUsd = 0, totalClientPayoutEgp = 0;
    allMessages.forEach(m => {
      const payout = parseFloat(m.payout || "0");
      const clientPayout = parseFloat(m.clientPayout || "0");
      const isEgp = m.currency === "EGP" || m.currency === "£E";
      if (isEgp) { totalPayoutEgp += payout; totalClientPayoutEgp += clientPayout; }
      else        { totalPayoutUsd += payout; totalClientPayoutUsd += clientPayout; }
    });

    const approvedRequests = (await storage.getCreditRequests()).filter(cr => cr.status === "approved");
    let totalWithdrawnUsd = 0, totalWithdrawnEgp = 0;
    approvedRequests.forEach(cr => {
      const amt = parseFloat(cr.amount || "0");
      if (cr.currency === "EGP" || cr.currency === "£E") totalWithdrawnEgp += amt;
      else totalWithdrawnUsd += amt;
    });

    const profitUsd = totalClientPayoutUsd - totalPayoutUsd;
    const profitEgp = totalClientPayoutEgp - totalPayoutEgp;
    const adminCount = admins.length || 1;
    const rate = await getUsdToEgpRate();

    return res.json({
      profit: { usd: profitUsd.toFixed(2), egp: profitEgp.toFixed(2), totalEgp: (convertUsdToEgp(profitUsd, rate) + profitEgp).toFixed(2) },
      totalPayout: { usd: totalPayoutUsd.toFixed(2), egp: totalPayoutEgp.toFixed(2), totalEgp: (convertUsdToEgp(totalPayoutUsd, rate) + totalPayoutEgp).toFixed(2) },
      totalClientPayout: { usd: totalClientPayoutUsd.toFixed(2), egp: totalClientPayoutEgp.toFixed(2), totalEgp: (convertUsdToEgp(totalClientPayoutUsd, rate) + totalClientPayoutEgp).toFixed(2) },
      totalAgentBalances: { usd: totalAgentUsd.toFixed(2), egp: totalAgentEgp.toFixed(2) },
      totalWithdrawn: { usd: totalWithdrawnUsd.toFixed(2), egp: totalWithdrawnEgp.toFixed(2) },
      remaining: { usd: (totalAgentUsd - totalWithdrawnUsd).toFixed(2), egp: (totalAgentEgp - totalWithdrawnEgp).toFixed(2) },
      exchangeRate: rate,
      adminCount,
      perAdmin: { usd: (profitUsd / adminCount).toFixed(2), egp: (profitEgp / adminCount).toFixed(2) },
      admins: admins.map(a => ({
        id: a.id,
        name: `${a.firstName} ${a.secondName}`,
        shareUsd: (profitUsd / adminCount).toFixed(2),
        shareEgp: (profitEgp / adminCount).toFixed(2),
      })),
    });
  });

  router.post("/admin/recalculate-balances", requireAdmin, async (_req, res) => {
    await storage.recalculateAgentBalances();
    return res.json({ message: "Agent balances recalculated successfully from CDR data" });
  });
}
