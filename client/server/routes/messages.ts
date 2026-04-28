// @ts-nocheck
import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin, requireAuthOrApiToken } from "../middleware/auth";
import { insertMessageSchema } from "@shared/schema";
import { dispatchWebhook } from "./webhook";
import { triggerHttpForwarding } from "../lib/http-forwarding";

// Helper: resolve a user from session — checks users table then clients table
async function resolveSessionUser(sessionUserId: string): Promise<any | null> {
  const user = await storage.getUser(sessionUserId);
  if (user) return user;

  const allClients = await storage.getClients();
  const client = allClients.find(c => c.id === sessionUserId || c.username === sessionUserId);
  if (client) {
    return {
      id: client.id, username: client.username, email: client.email, role: "client",
      firstName: client.name || client.username, secondName: "",
      isActive: client.status === "active", createdAt: client.createdAt,
    };
  }

  // Last resort: match by username in users
  const allUsers = await storage.getUsers();
  return allUsers.find(u => u.username === sessionUserId) || null;
}

// Helper: build ownership filters by role
function buildOwnershipFilters(userId: string, role: string, query: Record<string, unknown>) {
  const page = parseInt(query.page as string) || 1;
  const queriedLimit = parseInt(query.pageSize as string) || parseInt(query.limit as string);
  const pageSize = queriedLimit > 0 ? queriedLimit : 10000;
  const base: Record<string, unknown> = {
    startDate: query.startDate ? new Date(query.startDate as string) : undefined,
    endDate: query.endDate ? new Date(query.endDate as string) : undefined,
    searchNumber: query.searchNumber || query.number,
    searchCli: query.searchCli || query.cli,
    provider: query.provider,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
  if (role === "admin")        { base.excludeTest = true; }
  else if (role === "tester")  { base.ownerUserId = userId; }
  else if (role === "agent")   { base.agentId = userId; base.includeAgentOwn = true; }
  else if (role === "client")  { base.clientId = userId; base.ownerRole = "CLIENT"; }
  else                          { base.ownerUserId = userId; }
  return base;
}

// Helper: enrich messages with agent/user/client names
async function enrichMessages(rows: Record<string, unknown>[]) {
  const allUsers = await storage.getUsers();
  const allClients = await storage.getClients();
  const userMap = new Map<string, any>();

  // Map users
  allUsers.forEach(u => {
    userMap.set(u.id, { 
      firstName: u.firstName, 
      secondName: u.secondName, 
      role: u.role, 
      username: u.username 
    });
  });

  // Map clients (overwriting if ID matches, though IDs should be unique across tables)
  allClients.forEach(c => {
    userMap.set(c.id, { 
      firstName: c.name || c.username, 
      secondName: "", 
      role: "client", 
      username: c.username 
    });
  });

  return rows.map((msg: any) => {
    const getName = (id: string | null) => {
      if (!id) return null;
      const info = userMap.get(id);
      if (!info) return null;
      
      if (info.role === 'admin') {
        return 'admin';
      }
      if (info.role === 'sub_admin' || info.role === 'tester') {
        return info.username || 'System Account';
      }
      
      const first = info.firstName || info.username || "";
      const second = info.secondName || "";
      return `${first} ${second}`.trim();
    };

    return {
      ...msg,
      range: msg.rangeName || "-",
      agentName: getName(msg.agentId),
      userName: getName(msg.ownerUserId),
      clientName: getName(msg.clientId) || msg.clientName || "-", // Fallback to recorded clientName if ID lookup fails
      userRole: msg.ownerUserId ? userMap.get(msg.ownerUserId)?.role || null : null,
    };
  });
}

export function registerMessageRoutes(router: Router) {
  router.get("/messages", requireAdmin, async (_req, res) => {
    res.json(await storage.getMessages());
  });

  router.get("/messages/with-users", requireAuth, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });

    const requester = await resolveSessionUser(sessionUserId);
    if (!requester) return res.status(401).json({ message: "User not found" });

    const filters = buildOwnershipFilters(requester.id, requester.role, req.query);
    const { messages: rows } = await storage.getMessagesWithOwnership(filters);
    const enriched = await enrichMessages(rows);
    
    // Sanitize values for web view
    const isAdmin = requester.role === "admin" || requester.role === "sub_admin" || requester.role === "tester";
    
    const sanitized = enriched.map((msg: any) => {
      if (isAdmin) return msg;

      const responseObj = { ...msg };
      if (requester.role === "agent") {
        responseObj.payout = msg.agentPayout || msg.payout;
      } else if (requester.role === "client") {
        responseObj.payout = msg.clientPayout;
      }
      
      return responseObj;
    });

    return res.json(sanitized);
  });

  router.get("/messages/cdr", requireAuthOrApiToken, async (req, res) => {
    let reqUser: any = null;
    const isApiTokenRequest = !!(req as any).tokenUser;

    if (isApiTokenRequest) {
      reqUser = (req as any).tokenUser;
    } else {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
      reqUser = await resolveSessionUser(sessionUserId);
      if (!reqUser) return res.status(401).json({ message: "User not found" });
    }

    const filters = buildOwnershipFilters(reqUser.id, reqUser.role, req.query);
    const { messages: rows } = await storage.getMessagesWithOwnership(filters);
    const enriched = await enrichMessages(rows);

    const isAdmin = reqUser.role === "admin" || reqUser.role === "sub_admin";

    // إذا كان الأدمن من الويب، بيشوف كل حاجة.. غير كدة (عميل، أو API)، ننضف البيانات
    const sanitized = enriched.map((msg: any) => {
      if (isAdmin && !isApiTokenRequest) return msg;

      // ترتيب الحقول بناءً على طلب العميل: time, number, cllr, agentPayout
      const responseObj: any = {
        time: msg.time,
        number: msg.number,
        cllr: msg.cllr,
      };

      if (reqUser.role === "agent") {
        responseObj.payout = msg.agentPayout || msg.payout; // My Payout for agent = agentPayout
        responseObj.agentPayout = msg.agentPayout;
        responseObj.clientPayout = msg.clientPayout; // ✅ Agent needs to see client payout
        responseObj.clientName = msg.clientName;     // ✅ Agent needs to see client name
        responseObj.clientId = msg.clientId;          // ✅ Agent needs client ID for filtering
      } else if (reqUser.role === "client") {
        responseObj.clientPayout = msg.clientPayout;
        responseObj.payout = msg.clientPayout; // My Payout for client = clientPayout
      } else {
        responseObj.payout = msg.payout;
      }

      // إضافة باقي الحقول الأساسية
      responseObj.content = msg.content;
      responseObj.cause = msg.cause;
      responseObj.currency = msg.currency;
      responseObj.range = msg.range;
      responseObj.id = msg.id;

      return responseObj;
    });

    return res.json(sanitized);
  });

  router.post("/messages", requireAuth, async (req, res) => {
    const data = insertMessageSchema.parse(req.body);
    const numInfo = await storage.getNumberRegistrationInfo(data.number);
    if (!numInfo) return res.status(400).json({ message: "Destination number is not registered in SMS Numbers" });

    const receivedAt = data.time ? new Date(data.time) : new Date();
    const message = await storage.createMessage({
      ...data,
      range: numInfo.rangeName || data.range,
      userId: numInfo.userId || data.userId,
      clientName: numInfo.clientName || null,
      agentName: numInfo.agentName || null,
      clientPayout: numInfo.clientPayout || "0.00",
    });

    // ✅ Intentional: ownership failure must NOT fail message creation
    let ownership: unknown = null;
    try {
      ownership = await storage.resolveMessageOwnership(data.number, receivedAt);
      await storage.createMessageOwnership({
        messageId: message.id,
        ownerUserId: ownership.ownerUserId,
        ownerRole: ownership.ownerRole,
        agentId: ownership.agentId,
        clientId: ownership.clientId,
        rangeId: ownership.rangeId,
        rangeName: ownership.rangeName,
        numberId: ownership.numberId,
        payout: ownership.payout,
        agentPayout: ownership.agentPayout,
        clientPayout: ownership.clientPayout,
        currency: ownership.currency,
      });
    } catch (ownershipErr) {
      console.error(`[ownership] Failed for message ${message.id}:`, ownershipErr);
    }

    // ✅ Intentional: fire-and-forget — webhook/forwarding must NOT delay response
    setImmediate(async () => {
      try {
        const payload = {
          event: "message_received", timestamp: new Date().toISOString(),
          data: { message_id: message.id, number: message.number, cli: message.cli, content: message.content, received_at: message.time, range: message.range, provider: message.provider },
        };
        const userIds = new Set<string>();
        if (ownership?.agentId) userIds.add(ownership.agentId);
        if (ownership?.ownerUserId) userIds.add(ownership.ownerUserId);
        for (const uid of userIds) {
          const u = await storage.getUser(uid);
          if (u?.webhookUrl && u?.uniqueCode) await dispatchWebhook(u.webhookUrl, u.uniqueCode, { ...payload, api_token: u.uniqueCode });
        }
        if (ownership?.agentId) {
          await triggerHttpForwarding(ownership.agentId, {
            message_id: message.id, number: message.number, cli: message.cllr,
            content: message.content, received_at: message.time, range: message.range, provider: message.provider,
          });
        }
      } catch {}
    });

    return res.json(message);
  });
}
