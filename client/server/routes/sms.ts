import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin, requireAdminOrSubAdmin } from "../middleware/auth";
import { insertSmsRangeSchema, insertSmsNumberSchema, insertSmsTestNumberSchema, insertTestRequestSchema, insertNumberRequestSchema } from "@shared/schema";
import { z } from "zod";

export function registerSmsRoutes(router: Router) {
  console.log("[sms.ts] registerSmsRoutes called");
  router.get("/sms-ranges", requireAuth, async (req, res) => {
    try {
      const { countryId } = req.query;
      let ranges;
      if (countryId && countryId !== "all") {
        ranges = await storage.getSmsRangesByCountry(countryId as string);
      } else {
        ranges = await storage.getSmsRanges();
      }
      return res.json(ranges);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SMS ranges" });
    }
  });

  router.get("/admin/sms-ranges", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const ranges = await storage.getSmsRanges();
      return res.json(ranges);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SMS ranges" });
    }
  });

  router.post("/admin/sms-ranges", requireAdmin, async (req, res) => {
    try {
      const { adminId, phoneNumbers, ...rangeData } = req.body;
      
      const data = insertSmsRangeSchema.parse(rangeData);
      const range = await storage.createSmsRange(data);
      
      if (phoneNumbers && typeof phoneNumbers === 'string' && phoneNumbers.trim()) {
        const numbers = phoneNumbers.split('\n').map((n: string) => n.trim()).filter((n: string) => n);
        for (const number of numbers) {
          await storage.createSmsNumber({
            number,
            rangeId: range.id,
            userId: null,
            payout: rangeData.payout || "0.00",
            agentPayout: rangeData.agentPayout || "0.00",
          });
        }
      }
      
      return res.json(range);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create SMS range" });
    }
  });

  router.patch("/admin/sms-ranges/:id", requireAdmin, async (req, res) => {
    try {
      const { adminId, ...updateData } = req.body;
      
      const validatedData = insertSmsRangeSchema.partial().parse(updateData);

      // If range is being deactivated, unassign all numbers from non-admin users
      if (validatedData.active === false) {
        const rangeId = req.params.id as string;
        await storage.unassignSmsNumbersByRange(rangeId);
      }

      const updated = await storage.updateSmsRange(req.params.id as string, validatedData);
      return res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update SMS range" });
    }
  });

  router.delete("/admin/sms-ranges/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmsRange(req.params.id as string);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete SMS range" });
    }
  });

  // ✅ API جديد لحذف جميع الأرقام من رينج معين مع الاحتفاظ بالرينج
  router.delete("/admin/sms-ranges/:rangeId/numbers", requireAdmin, async (req, res) => {
    try {
      const rangeId = req.params.rangeId as string;
      
      const range = await storage.getSmsRange(rangeId);
      if (!range) {
        return res.status(404).json({ message: "Range not found" });
      }

      const rangeNumbers = await storage.getSmsNumbersByRange(rangeId);
      
      if (rangeNumbers.length === 0) {
        return res.status(400).json({ message: "No numbers found in this range" });
      }

      const numberIds = rangeNumbers.map(n => n.id);
      const deleted = await storage.deleteSmsNumbersByIds(numberIds);

      await storage.updateSmsRangeCounts(rangeId, 0, 0);

      return res.json({
        success: true, 
        deleted: deleted,
        message: `Deleted ${deleted} numbers from range "${range.name}"`
      });
    } catch (error) {
      console.error("Error deleting range numbers:", error);
      return res.status(500).json({ message: "Failed to delete range numbers" });
    }
  });

  router.get("/test-requests", requireAuth, async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      if (user && (user.role === "admin" || user.role === "tester")) {
        const requests = await storage.getTestRequests();
        return res.json(requests);
      }
      const requests = await storage.getTestRequests(userId);
      return res.json(requests);
    } catch (error) {
      res.status(500).json({ message: "Failed to get test requests" });
    }
  });

  router.get("/tester-dashboard-stats", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const user = await storage.getUser(userId);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setDate(yesterdayStart.getDate() - 1);
      const weekStart = new Date(todayStart);
      weekStart.setDate(weekStart.getDate() - 7);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      let matchedMessages: { time: Date | string | null }[] = [];
      if (user) {
        const historyEntries = await storage.getNumberAssignmentsByUser(user.id);
        const testNumbers = await storage.getSmsTestNumbers();
        const userSmsNumbers = await storage.getSmsNumbersByUser(user.id);
        const userPhoneNumbers = await storage.getPhoneNumbersByUser(user.id);

        const numberEntries: { clean: string; assignedAt: Date | null; removedAt: Date | null }[] = [];
        const addedNums = new Set<string>();

        for (const sn of userSmsNumbers) {
          if (sn.clientId) continue; // skip numbers assigned to clients
          const clean = sn.number.replace(/[^0-9+]/g, '');
          if (!addedNums.has(clean)) {
            addedNums.add(clean);
            numberEntries.push({ clean, assignedAt: null, removedAt: null });
          }
        }

        for (const pn of userPhoneNumbers) {
          const clean = pn.number.replace(/[^0-9+]/g, '');
          if (!addedNums.has(clean)) {
            addedNums.add(clean);
            numberEntries.push({ clean, assignedAt: null, removedAt: null });
          }
        }

        for (const h of historyEntries) {
          const clean = h.number.replace(/[^0-9+]/g, '');
          if (!addedNums.has(clean)) {
            addedNums.add(clean);
            numberEntries.push({
              clean,
              assignedAt: h.assignedAt ? new Date(h.assignedAt) : null,
              removedAt: h.removedAt ? new Date(h.removedAt) : null,
            });
          }
        }
        for (const tn of testNumbers) {
          const assignedAt = tn.createdAt ? new Date(tn.createdAt) : null;
          const nums = tn.numbers.split(",").map((n: string) => n.trim().replace(/[^0-9+]/g, '')).filter(Boolean);
          for (const num of nums) {
            if (!addedNums.has(num)) {
              addedNums.add(num);
              numberEntries.push({ clean: num, assignedAt, removedAt: null });
            }
          }
        }

        if (numberEntries.length > 0) {
          const statsCutoff = new Date(now.getFullYear(), 0, 1);
          const allMessages = await storage.getMessages();
          matchedMessages = allMessages.filter(msg => {
            if (!msg.number) return false;
            const t = msg.time ? new Date(msg.time).getTime() : 0;
            if (t < statsCutoff.getTime()) return false;
            const cleanNum = msg.number.replace(/[^0-9+]/g, '');
            const msgTime = msg.time ? new Date(msg.time) : null;
            for (const entry of numberEntries) {
              const matched = entry.clean === cleanNum || entry.clean.endsWith(cleanNum) || cleanNum.endsWith(entry.clean);
              if (matched) {
                if (entry.assignedAt && msgTime && msgTime < entry.assignedAt) continue;
                if (entry.removedAt && msgTime && msgTime > entry.removedAt) continue;
                return true;
              }
            }
            return false;
          });
        }
      }

      const todayCount = matchedMessages.filter((r) => {
        const d = r.time ? new Date(r.time) : null;
        return d && d >= todayStart;
      }).length;

      const yesterdayCount = matchedMessages.filter((r) => {
        const d = r.time ? new Date(r.time) : null;
        return d && d >= yesterdayStart && d < todayStart;
      }).length;

      const weekCount = matchedMessages.filter((r) => {
        const d = r.time ? new Date(r.time) : null;
        return d && d >= weekStart;
      }).length;

      const monthCount = matchedMessages.filter((r) => {
        const d = r.time ? new Date(r.time) : null;
        return d && d >= monthStart;
      }).length;

      const yearStart = new Date(now.getFullYear(), 0, 1);
      const yearCount = matchedMessages.filter((r) => {
        const d = r.time ? new Date(r.time) : null;
        return d && d >= yearStart;
      }).length;

      const totalCount = matchedMessages.length;

      const last7Days: { day: string; count: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const dayStart = new Date(todayStart);
        dayStart.setDate(dayStart.getDate() - i);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        const dayName = dayStart.toLocaleDateString("en-US", { weekday: "short" });
        const count = matchedMessages.filter((r) => {
          const d = r.time ? new Date(r.time) : null;
          return d && d >= dayStart && d < dayEnd;
        }).length;
        last7Days.push({ day: dayName, count });
      }

      return res.json({ todayCount, yesterdayCount, weekCount, monthCount, yearCount, totalCount, last7Days });
    } catch (error) {
      res.status(500).json({ message: "Failed to get tester dashboard stats" });
    }
  });

  // ✅ مسار tester-recent-sms - يجلب رسائل أرقام sms_test_numbers + حسابات tester فقط
  // ✅ Optimized: uses targeted DB query instead of loading ALL messages
  router.get("/tester-recent-sms", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const sessionUser = await storage.getUser(sessionUserId);
      const isAdminViewing = sessionUser?.role === "admin";

      const allRanges = await storage.getSmsRanges();
      const rangeMap = new Map(allRanges.map(r => [r.id, r.name]));

      const numberToRange = new Map<string, string>();
      const allCleanNumbers: string[] = [];
      const addedNumbers = new Set<string>();

      // 1. أرقام الـ sms_test_numbers المضافة من الأدمن
      const testNumbers = await storage.getSmsTestNumbers();
      for (const tn of testNumbers) {
        const nums = tn.numbers.split(",").map((n: string) => n.trim().replace(/[^0-9+]/g, '')).filter(Boolean);
        for (const num of nums) {
          if (!addedNumbers.has(num)) {
            addedNumbers.add(num);
            numberToRange.set(num, tn.countryName);
            allCleanNumbers.push(num);
          }
        }
      }

      // 2. أرقام حسابات الـ tester فقط (مش الحسابات العادية)
      const allUsers = await storage.getUsers();
      const testerUsers = allUsers.filter(u => u.role === "tester");
      for (const tu of testerUsers) {
        const smsNums = await storage.getSmsNumbersByUser(tu.id);
        for (const sn of smsNums) {
          const clean = sn.number.replace(/[^0-9+]/g, '');
          if (!addedNumbers.has(clean)) {
            addedNumbers.add(clean);
            numberToRange.set(clean, sn.rangeId ? rangeMap.get(sn.rangeId) || "" : "");
            allCleanNumbers.push(clean);
          }
        }
      }

      // 3. أرقام sms_numbers المعلّمة كـ isTest
      const allSmsNumbers = await storage.getSmsNumbers();
      for (const sn of allSmsNumbers) {
        if (sn.isTest) {
          const clean = (sn.number || '').replace(/[^0-9+]/g, '');
          if (clean && !addedNumbers.has(clean)) {
            addedNumbers.add(clean);
            numberToRange.set(clean, sn.rangeId ? rangeMap.get(sn.rangeId) || "Assigned" : "Assigned");
            allCleanNumbers.push(clean);
          }
        }
      }

      if (allCleanNumbers.length === 0) {
        console.log("[tester-recent-sms] No active test numbers found.");
      }

      // Parse date filters
      const startDateStr = req.query.startDate as string | undefined;
      const endDateStr = req.query.endDate as string | undefined;
      const startDate = startDateStr ? new Date(startDateStr) : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const endDate = endDateStr ? new Date(endDateStr) : new Date();

      // ✅ Optimized: query DB directly instead of loading ALL messages
      const matched = await storage.getTestPanelMessages(allCleanNumbers, startDate, endDate);

      const result = matched.map(msg => {
        const cleanNum = (msg.number || '').replace(/[^0-9+]/g, '');
        let rangeName = "";
        for (const [tNum, rName] of Array.from(numberToRange)) {
          if (tNum === cleanNum || tNum.endsWith(cleanNum) || cleanNum.endsWith(tNum)) {
            rangeName = rName;
            break;
          }
        }
        const cliRaw = msg.cllr || "";
        const maskedCli = isAdminViewing
          ? cliRaw
          : (cliRaw.length > 2 ? cliRaw.substring(0, 2) + "X".repeat(cliRaw.length - 2) : cliRaw);
        return {
          id: msg.id,
          time: msg.time,
          rangeName,
          number: msg.number,
          cli: maskedCli,
          sms: isAdminViewing ? (msg.content || "XXXXX") : "XXXXX",
        };
      });

      console.log(`[tester-recent-sms] Returning ${result.length} messages (from ${allCleanNumbers.length} test numbers)`);
      return res.json(result);
    } catch (error) {
      console.error("[tester-recent-sms] Error:", error);
      return res.status(500).json({ message: "Failed to get tester recent SMS" });
    }
  });

  router.post("/test-requests", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
      const data = insertTestRequestSchema.parse({ ...req.body, userId: sessionUserId });
      const request = await storage.createTestRequest(data);
      return res.json(request);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create test request" });
    }
  });

  router.get("/users-with-numbers", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const requestUser = await storage.getUser(sessionUserId);
      if (!requestUser) {
        return res.status(401).json({ message: "User not found" });
      }

      if (requestUser.role !== "admin" && requestUser.role !== "tester" && requestUser.role !== "agent") {
        return res.status(403).json({ message: "Access denied" });
      }

      const users = await storage.getUsers();
      const [allPhoneNums, allSmsNums] = await Promise.all([
        storage.getPhoneNumbers(),
        storage.getSmsNumbers()
      ]);

      const phoneGroups = new Map<string, typeof allPhoneNums>();
      const smsGroups = new Map<string, typeof allSmsNums>();

      allPhoneNums.forEach(n => {
        if (!n.userId) return;
        if (!phoneGroups.has(n.userId)) phoneGroups.set(n.userId, []);
        phoneGroups.get(n.userId)!.push(n);
      });

      allSmsNums.forEach(n => {
        if (!n.userId) return;
        if (!smsGroups.has(n.userId)) smsGroups.set(n.userId, []);
        smsGroups.get(n.userId)!.push(n);
      });

      const usersWithNumbers = users.map(u => {
        const phoneNums = phoneGroups.get(u.id) || [];
        const smsNums = smsGroups.get(u.id) || [];
        const totalCount = phoneNums.length + smsNums.length;
        return {
          ...u,
          numberCount: totalCount,
          numbers: [...phoneNums, ...smsNums]
        };
      }).filter(u => u.numberCount > 0 && (u.role === 'agent' || u.role === 'tester'));
      
      return res.json(usersWithNumbers);
    } catch (error) {
      res.status(500).json({ message: "Failed to get users with numbers" });
    }
  });

  router.get("/sms-numbers", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const requestUser = await storage.getUser(sessionUserId);
      if (!requestUser) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      let smsNumbers = await storage.getSmsNumbers();
      const ranges = await storage.getSmsRanges();
      if (requestUser.role !== "admin") {
        smsNumbers = smsNumbers.filter(n => n.userId === sessionUserId);
      }
      const userIds = [...new Set(smsNumbers.map(n => n.userId).filter(Boolean))] as string[];
      const usersArr = await Promise.all(userIds.map(id => storage.getUser(id)));
      const usersMap = new Map(usersArr.filter((u): u is NonNullable<typeof u> => !!u).map(u => [u.id, u]));
      const smsNumbersWithDetails = smsNumbers.map((num) => {
        const user = num.userId ? usersMap.get(num.userId) ?? null : null;
        const range = ranges.find(r => r.id === num.rangeId);
        return {
          ...num,
          agent: user ? { id: user.id, username: user.username || user.email, firstName: user.firstName } : null,
          rangeName: range?.name || 'Unknown',
          provider: range?.provider || '',
          prefix: range?.prefix || '',
          payterm: range?.payterm || '7/1',
          maxSmsLimitDay: range?.maxSmsLimitDay ?? 0,
          countryId: range?.countryId || null,
        };
      });
      return res.json(smsNumbersWithDetails);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SMS numbers" });
    }
  });

  router.get("/agent/sms-numbers", requireAuth, async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const requestUser = await storage.getUser(userId);
      if (!requestUser) return res.status(403).json({ message: "Access denied" });

      let smsNumbers = await storage.getSmsNumbers();
      const ranges = await storage.getSmsRanges();
      const clients = await storage.getClients();

      if (requestUser.role !== "admin" && requestUser.role !== "tester") {
        if (requestUser.role === "client") {
          smsNumbers = smsNumbers.filter(n => n.clientId === userId);
        } else if (requestUser.role === "agent") {
          smsNumbers = smsNumbers.filter(n => n.userId === userId);
        } else {
          smsNumbers = smsNumbers.filter(n => n.userId === userId);
        }
      }

      const numbersWithDetails = smsNumbers.map((num) => {
        const range = ranges.find(r => r.id === num.rangeId);
        const client = num.clientId ? clients.find(c => c.id === num.clientId) : null;
        // Strip admin-only fields: payout (admin base price) is never exposed to agents/clients
        const { payout: _adminPayout, ...safeNum } = num as any;
        return {
          ...safeNum,
          agentPayout: num.agentPayout || "0.00",
          clientPayout: num.clientPayout || "0.00",
          rangeName: range?.name || "",
          rangePrefix: range?.prefix || "",
          rangeCurrency: range?.currency || "USD",
          limitDay: range?.maxSmsLimitDay || 0,
          limitWeek: range?.maxSmsLimitWeek || 0,
          clientName: client?.name || client?.username || "",
        };
      });

      return res.json(numbersWithDetails);
    } catch (error) {
      res.status(500).json({ message: "Failed to get agent SMS numbers" });
    }
  });

  router.patch("/agent/sms-numbers/:id/client", requireAuth, async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { clientId, clientPayout } = req.body;
      const numberId = req.params.id as string;
      const smsNumber = await storage.getSmsNumber(numberId);
      if (!smsNumber) return res.status(404).json({ message: "Number not found" });

      const requestUser = await storage.getUser(userId);
      const isAdmin = requestUser?.role === "admin" || requestUser?.role === "tester";
      if (!isAdmin && smsNumber.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      if (smsNumber.clientId && smsNumber.clientId !== clientId) {
        await storage.markNumberAssignmentRemoved(smsNumber.clientId, smsNumber.number);
      }

      const updated = await storage.updateSmsNumber(numberId, {
        clientId: clientId || null,
        clientPayout: clientPayout || "0.00",
      });

      if (clientId) {
        await storage.recordNumberAssignment(clientId, smsNumber.number, smsNumber.rangeId || undefined, clientPayout || "0.00", false);
      }

      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update number client" });
    }
  });

  router.post("/agent/sms-numbers/add-to-client", requireAuth, async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const requestUser = await storage.getUser(userId);
      if (!requestUser || (requestUser.role !== "agent" && requestUser.role !== "admin" && requestUser.role !== "tester")) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { rangeId, clientId, count, clientPayout } = req.body;
      if (!rangeId || !clientId || !count || count < 1) {
        return res.status(400).json({ message: "Range, client, and count are required" });
      }

      const client = await storage.getClient(clientId);
      if (!client) return res.status(404).json({ message: "Client not found" });

      if (requestUser.role === "agent") {
        const agentClients = await storage.getClientsByAgent(userId);
        if (!agentClients.some(c => c.id === clientId)) {
          return res.status(403).json({ message: "Client does not belong to you" });
        }
      }

      const agentNumbers = await storage.getSmsNumbersByUser(userId);
      const available = agentNumbers.filter(n => n.rangeId === rangeId && !n.clientId);
      if (available.length === 0) {
        return res.status(400).json({ message: "No available numbers in this range" });
      }

      const toAssign = available.slice(0, Math.min(count, available.length));
      const range = await storage.getSmsRange(rangeId);

      for (const num of toAssign) {
        await storage.updateSmsNumber(num.id, { 
          clientId,
          clientPayout: clientPayout || "0.00" 
        });
        await storage.recordNumberAssignment(clientId, num.number, rangeId, clientPayout || "0.00", false);
      }

      return res.json({ success: true, assigned: toAssign.length, available: available.length - toAssign.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to add numbers to client" });
    }
  });

  router.post("/agent/sms-numbers/remove-from-client", requireAuth, async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const requestUser = await storage.getUser(userId);
      if (!requestUser || (requestUser.role !== "agent" && requestUser.role !== "admin" && requestUser.role !== "tester")) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { rangeId, clientId, count } = req.body;
      if (!rangeId || !clientId || !count || count < 1) {
        return res.status(400).json({ message: "Range, client, and count are required" });
      }

      if (requestUser.role === "agent") {
        const agentClients = await storage.getClientsByAgent(userId);
        if (!agentClients.some(c => c.id === clientId)) {
          return res.status(403).json({ message: "Client does not belong to you" });
        }
      }

      const agentNumbers = await storage.getSmsNumbersByUser(userId);
      const clientNumbers = agentNumbers.filter(n => n.rangeId === rangeId && n.clientId === clientId);
      if (clientNumbers.length === 0) {
        return res.status(400).json({ message: "No numbers found for this client in this range" });
      }

      const toRemove = clientNumbers.slice(0, Math.min(count, clientNumbers.length));

      for (const num of toRemove) {
        await storage.updateSmsNumber(num.id, { clientId: null, clientPayout: "0.00" });
        await storage.markNumberAssignmentRemoved(clientId, num.number);
      }

      return res.json({ success: true, removed: toRemove.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove numbers from client" });
    }
  });

  router.post("/sms-numbers/assign-agent", requireAdmin, async (req, res) => {
    try {
      const { rangeId, agentId, count, numberIds, payout } = req.body;

      if (numberIds && Array.isArray(numberIds) && numberIds.length > 0) {
        if (!agentId && agentId !== "") {
          return res.status(400).json({ message: "Agent ID is required" });
        }
        const assignUserId = agentId === "" || agentId === "__none__" ? null : agentId;
        if (assignUserId) {
          const agent = await storage.getUser(assignUserId);
          if (!agent) {
            return res.status(404).json({ message: "Agent not found" });
          }
        }
        const assigned = [];
        for (const numId of numberIds) {
          const updateData: Record<string, unknown> = { userId: assignUserId };
          if (!assignUserId) {
            updateData.clientId = null;
            updateData.clientPayout = "0.00";
          }
          if (payout !== undefined && payout !== "") {
            updateData.agentPayout = payout;
          }
          const updated = await storage.updateSmsNumber(numId, updateData);
          if (updated && assignUserId) {
            await storage.recordNumberAssignment(assignUserId, updated.number, updated.rangeId || undefined, payout || updated.payout || "0.00", updated.isTest || false);
          }
          assigned.push(updated);
        }
        return res.json({ success: true, assigned: assigned.length });
      }

      if (!rangeId || !agentId || !count || count < 1) {
        return res.status(400).json({ message: "Range, agent, and count are required" });
      }
      const agent = await storage.getUser(agentId);
      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const rangeNumbers = await storage.getSmsNumbersByRange(rangeId);
      const unassigned = rangeNumbers.filter(n => !n.userId);
      if (unassigned.length === 0) {
        return res.status(400).json({ message: "No available numbers in this range" });
      }
      const toAssign = unassigned.slice(0, Math.min(count, unassigned.length));
      const assigned = [];
      for (const num of toAssign) {
        const updateData: Record<string, unknown> = { userId: agentId };
        if (payout !== undefined && payout !== "") {
          updateData.agentPayout = payout;
        }
        const updated = await storage.updateSmsNumber(num.id, updateData);
        await storage.recordNumberAssignment(agentId, num.number, num.rangeId || undefined, payout || num.payout || "0.00", num.isTest || false);
        assigned.push(updated);
      }
      return res.json({ success: true, assigned: assigned.length, total: unassigned.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to assign numbers to agent" });
    }
  });

  router.get("/sms-numbers/by-range/:rangeId", requireAuth, async (req, res) => {
    try {
      const smsNumbers = await storage.getSmsNumbersByRange(req.params.rangeId as string);
      return res.json(smsNumbers);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SMS numbers by range" });
    }
  });

  router.get("/sms-numbers/by-user/:userId", requireAuth, async (req, res) => {
    try {
      const smsNumbers = await storage.getSmsNumbersByUser(req.params.userId as string);
      return res.json(smsNumbers);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SMS numbers by user" });
    }
  });

  router.get("/users-with-ranges", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const requestUser = await storage.getUser(sessionUserId);
      if (!requestUser || (requestUser.role !== "admin" && requestUser.role !== "tester" && requestUser.role !== "agent")) {
        return res.status(403).json({ message: "Access denied" });
      }

      let users = await storage.getUsers();
      const [smsRanges, allSmsNums] = await Promise.all([
        storage.getSmsRanges(),
        storage.getSmsNumbers()
      ]);
      
      if (requestUser.role === "agent") {
        users = users.filter(u => u.id === sessionUserId);
      } else {
        users = users.filter(u => u.role !== 'admin' && u.role !== 'sub_admin');
      }

      const smsGroups = new Map<string, typeof allSmsNums>();
      allSmsNums.forEach(n => {
        if (!n.userId) return;
        if (!smsGroups.has(n.userId)) smsGroups.set(n.userId, []);
        smsGroups.get(n.userId)!.push(n);
      });
      
      const usersWithRanges = users.map((user) => {
        const numbers = smsGroups.get(user.id) || [];
        
        const rangeGroups: { [key: string]: { rangeId: string; rangeName: string; numberCount: number; numbers: Record<string, unknown>[] } } = {};
        
        for (const num of numbers) {
          if (num.rangeId) {
            if (!rangeGroups[num.rangeId]) {
              const range = smsRanges.find(r => r.id === num.rangeId);
              rangeGroups[num.rangeId] = {
                rangeId: num.rangeId,
                rangeName: range?.name || "Unknown",
                numberCount: 0,
                numbers: []
              };
            }
            rangeGroups[num.rangeId].numberCount++;
            rangeGroups[num.rangeId].numbers.push(num as any);
          }
        }
        
        return {
          id: user.id,
          username: user.username,
          firstName: user.firstName,
          secondName: user.secondName,
          email: user.email,
          ranges: Object.values(rangeGroups),
          totalNumbers: numbers.length
        };
      });
      
      return res.json(usersWithRanges);
    } catch (error) {
      res.status(500).json({ message: "Failed to get users with ranges" });
    }
  });

  router.delete("/sms-numbers/by-range-user", requireAdmin, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId!;
      const rangeId = req.query.rangeId as string;
      const userId = req.query.userId as string;
      const count = parseInt(req.query.count as string) || 0;
      
      if (!rangeId || !userId || count <= 0) {
        return res.status(400).json({ message: "Invalid parameters" });
      }
      
      const adminUser = await storage.getUser(sessionUserId);
      
      const userNumbers = await storage.getSmsNumbersByUser(userId);
      const numbersInRange = userNumbers.filter(n => n.rangeId === rangeId);
      const toDelete = numbersInRange.slice(0, count);
      
      const targetUser = await storage.getUser(userId);
      const range = await storage.getSmsRange(rangeId);
      const wIp = req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.ip || '';
      
      for (const num of toDelete) {
        await storage.deleteSmsNumber(num.id);
      }
      
      try {
        await storage.createWithdrawLog({
          userId: sessionUserId,
          username: adminUser?.username || adminUser?.email || '',
          role: adminUser?.role || 'admin',
          clientId: userId,
          clientName: targetUser?.username || targetUser?.email || userId,
          rangeId,
          rangeName: range?.name || rangeId,
          action: "Withdraw",
          status: "success",
          ipAddress: wIp,
          userAgent: req.headers['user-agent'] || '',
          details: `Withdrew ${toDelete.length} numbers from range`,
        });
      } catch (e) { /* ignore */ }
      
      return res.json({ deleted: toDelete.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete numbers" });
    }
  });

  router.post("/sms-numbers/reclaim/:userId", requireAdmin, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId!;
      const userId = req.params.userId as string;
      const { rangeId } = req.body || {};

      const adminUser = await storage.getUser(sessionUserId);
      const targetUser = await storage.getUser(userId);

      let userNumbers = await storage.getSmsNumbersByUser(userId);
      if (rangeId) {
        userNumbers = userNumbers.filter(n => n.rangeId === rangeId);
      }

      let reclaimed = 0;
      for (const num of userNumbers) {
        await storage.updateSmsNumber(num.id, { userId: null, clientId: null } as any);
        reclaimed++;
      }

      const wIp = req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.ip || '';
      try {
        await storage.createWithdrawLog({
          userId: sessionUserId,
          username: adminUser?.username || adminUser?.email || '',
          role: adminUser?.role || 'admin',
          clientId: userId,
          clientName: targetUser?.username || targetUser?.email || userId,
          action: "Reclaim",
          status: "success",
          ipAddress: wIp,
          userAgent: req.headers['user-agent'] || '',
          details: `Reclaimed ${reclaimed} numbers from user${rangeId ? ` (range: ${rangeId})` : ''}`,
        });
      } catch (e) { /* ignore */ }

      return res.json({ reclaimed });
    } catch (error) {
      res.status(500).json({ message: "Failed to reclaim numbers" });
    }
  });

  router.delete("/sms-numbers/by-user/:userId", requireAdmin, async (req, res) => {
    try {
      const sessionUserId = req.session?.userId!;
      const userId = req.params.userId as string;
      
      const adminUser = await storage.getUser(sessionUserId);
      
      const userNumbers = await storage.getSmsNumbersByUser(userId);
      const targetUser = await storage.getUser(userId);
      const wIp = req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.ip || '';
      
      for (const num of userNumbers) {
        await storage.deleteSmsNumber(num.id);
      }
      
      try {
        await storage.createWithdrawLog({
          userId: sessionUserId,
          username: adminUser?.username || adminUser?.email || '',
          role: adminUser?.role || 'admin',
          clientId: userId,
          clientName: targetUser?.username || targetUser?.email || userId,
          action: "Withdraw",
          status: "success",
          ipAddress: wIp,
          userAgent: req.headers['user-agent'] || '',
          details: `Withdrew all ${userNumbers.length} numbers from user`,
        });
      } catch (e) { /* ignore */ }
      
      return res.json({ deleted: userNumbers.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete user numbers" });
    }
  });

  router.post("/sms-numbers", requireAdmin, async (req, res) => {
    try {
      const data = insertSmsNumberSchema.parse(req.body);
      const smsNumber = await storage.createSmsNumber(data);
      if (smsNumber && smsNumber.userId) {
        await storage.recordNumberAssignment(
          smsNumber.userId,
          smsNumber.number,
          smsNumber.rangeId || undefined,
          smsNumber.payout || "0.00",
          smsNumber.isTest || false
        );
      }
      return res.json(smsNumber);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create SMS number" });
    }
  });

  router.post("/sms-numbers/bulk", requireAdmin, async (req, res) => {
    try {
      const { numbers } = req.body;
      if (!Array.isArray(numbers)) {
        return res.status(400).json({ message: "Numbers must be an array" });
      }

      const rangePayoutCache: Record<string, string> = {};
      const rangeAgentPayoutCache: Record<string, string> = {};
      const numbersWithPayout = await Promise.all(numbers.map(async (num) => {
        if (!num.payout || num.payout === "0.00" || num.payout === "0") {
          if (num.rangeId) {
            if (!rangePayoutCache[num.rangeId]) {
              const range = await storage.getSmsRange(num.rangeId);
              rangePayoutCache[num.rangeId] = range?.payout || "0.00";
            }
            num.payout = rangePayoutCache[num.rangeId];
          }
        }
        
        if (!num.agentPayout || num.agentPayout === "0.00" || num.agentPayout === "0") {
          if (num.rangeId) {
            if (!rangeAgentPayoutCache[num.rangeId]) {
              const range = await storage.getSmsRange(num.rangeId);
              rangeAgentPayoutCache[num.rangeId] = (range as any)?.agentPayout || "0.00";
            }
            num.agentPayout = rangeAgentPayoutCache[num.rangeId];
          }
        }
        
        return num;
      }));
      
      const createdNumbers = await storage.createSmsNumbers(numbersWithPayout);
      for (const created of createdNumbers) {
        if (created && created.userId) {
          await storage.recordNumberAssignment(
            created.userId,
            created.number,
            created.rangeId || undefined,
            created.payout || "0.00",
            created.isTest || false
          );
        }
      }
      return res.json(createdNumbers);
    } catch (error) {
      res.status(500).json({ message: "Failed to create SMS numbers" });
    }
  });

  router.post("/sms-numbers/bulk-test", requireAdmin, async (req, res) => {
    try {
      const { rangeId, quantity } = req.body;
      if (!rangeId || typeof rangeId !== "string") {
        return res.status(400).json({ message: "Valid range ID is required" });
      }
      if (!quantity || typeof quantity !== "number" || quantity < 1 || quantity > 1000) {
        return res.status(400).json({ message: "Quantity must be between 1 and 1000" });
      }
      
      const allRanges = await storage.getSmsRanges();
      const range = allRanges.find(r => r.id === rangeId);
      if (!range) {
        return res.status(400).json({ message: "Selected range does not exist" });
      }
      
      const generatedNumbers: string[] = [];
      for (let i = 0; i < quantity; i++) {
        const randomNum = Math.floor(1000000000 + Math.random() * 9000000000).toString();
        generatedNumbers.push(`+${randomNum}`);
      }
      
      const testNumber = await storage.createSmsTestNumber({
        countryId: range.countryId,
        countryName: range.name,
        numbers: generatedNumbers.join(", "),
        quantity: quantity,
      });
      
      return res.json(testNumber);
    } catch (error) {
      res.status(500).json({ message: "Failed to create test numbers" });
    }
  });

  router.post("/sms-numbers/mark-test", requireAdmin, async (req, res) => {
    try {
      const { numberIds } = req.body;
      if (!Array.isArray(numberIds) || numberIds.length === 0) {
        return res.status(400).json({ message: "numberIds must be a non-empty array" });
      }
      
      const updated = await storage.markSmsNumbersAsTest(numberIds);
      
      const validNumbers = await storage.getSmsNumbersByIds(numberIds);
      
      const rangeGroups = new Map<string, string[]>();
      for (const num of validNumbers) {
        const rangeId = num.rangeId || "unknown";
        if (!rangeGroups.has(rangeId)) rangeGroups.set(rangeId, []);
        rangeGroups.get(rangeId)!.push(num.number);
      }
      
      const allRanges = await storage.getSmsRanges();
      for (const [rangeId, numbers] of Array.from(rangeGroups)) {
        const range = allRanges.find(r => r.id === rangeId);
        const rangeName = range?.name || "Unknown";
        const countryId = range?.countryId || null;
        await storage.createSmsTestNumber({
          countryId,
          countryName: rangeName,
          numbers: numbers.join(", "),
          quantity: numbers.length,
        });
      }
      
      return res.json({ updated });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark numbers as test" });
    }
  });

  router.patch("/sms-numbers/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateSmsNumber(req.params.id as string, req.body);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update SMS number" });
    }
  });

  router.delete("/sms-numbers/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmsNumber(req.params.id as string);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete SMS number" });
    }
  });

  // ✅ مسار sms-test-numbers - يعرض أرقام sms_test_numbers + أرقام حسابات tester فقط
  router.get("/sms-test-numbers", requireAuth, async (req, res) => {
    try {
      let testNumbers = await storage.getSmsTestNumbers();

      const existingNumbers = new Set(
        testNumbers.flatMap(tn => tn.numbers.split(",").map((n: string) => n.trim()))
      );

      const ranges = await storage.getSmsRanges();
      const rangeMap = new Map(ranges.map(r => [r.id, r.name]));

      const addUserNumbers = async (userId: string, prefix: string) => {
        const userNumbers = await storage.getSmsNumbersByUser(userId);
        if (userNumbers.length === 0) return;

        const grouped = new Map<string, string[]>();
        for (const num of userNumbers) {
          if (existingNumbers.has(num.number)) continue;
          existingNumbers.add(num.number);

          const rangeName = num.rangeId ? (rangeMap.get(num.rangeId) || "Assigned") : "Assigned";
          if (!grouped.has(rangeName)) grouped.set(rangeName, []);
          grouped.get(rangeName)!.push(num.number);
        }

        for (const [rangeName, numbers] of Array.from(grouped)) {
          if (numbers.length > 0) {
            testNumbers.push({
              id: `${prefix}-${rangeName.replace(/\s+/g, '-')}`,
              countryId: null,
              countryName: rangeName,
              numbers: numbers.join(", "),
              quantity: numbers.length,
              createdAt: new Date(),
            } as any);
          }
        }
      };

      // فقط حسابات الـ tester - مش الحسابات العادية
      const allUsers = await storage.getUsers();
      const testerUsers = allUsers.filter(u => u.role === "tester");
      for (const tu of testerUsers) {
        await addUserNumbers(tu.id, `tester-${tu.username}`);
      }

      // ✅ إضافة أرقام sms_numbers المعلّمة كـ isTest
      const allSmsNumbers = await storage.getSmsNumbers();
      const isTestGrouped = new Map<string, string[]>();
      for (const sn of allSmsNumbers) {
        if (sn.isTest && !existingNumbers.has(sn.number)) {
          existingNumbers.add(sn.number);
          const rangeName = sn.rangeId ? (rangeMap.get(sn.rangeId) || "Assigned") : "Assigned";
          if (!isTestGrouped.has(rangeName)) isTestGrouped.set(rangeName, []);
          isTestGrouped.get(rangeName)!.push(sn.number);
        }
      }
      for (const [rangeName, numbers] of Array.from(isTestGrouped)) {
        if (numbers.length > 0) {
          testNumbers.push({
            id: `istest-${rangeName.replace(/\s+/g, '-')}`,
            countryId: null,
            countryName: rangeName,
            numbers: numbers.join(", "),
            quantity: numbers.length,
            createdAt: new Date(),
          } as any);
        }
      }

      console.log(`[sms-test-numbers] Returning ${testNumbers.length} test number entries (${existingNumbers.size} unique numbers)`);
      return res.json(testNumbers);
    } catch (error) {
      console.error("[sms-test-numbers] Error:", error);
      return res.status(500).json({ message: "Failed to get SMS test numbers" });
    }
  });

  router.post("/sms-test-numbers", requireAdmin, async (req, res) => {
    try {
      const data = insertSmsTestNumberSchema.parse(req.body);
      const testNumber = await storage.createSmsTestNumber(data);
      return res.json(testNumber);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create SMS test number" });
    }
  });

  router.patch("/sms-test-numbers/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateSmsTestNumber(req.params.id as string, req.body);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update SMS test number" });
    }
  });

  router.post("/sms-numbers/delete-test-batch", requireAdmin, async (req, res) => {
    try {
      const { numberIds } = req.body;
      if (!Array.isArray(numberIds) || numberIds.length === 0) {
        return res.status(400).json({ message: "numberIds must be a non-empty array" });
      }

      const numsToDelete = await storage.getSmsNumbersByIds(numberIds);
      const numberStrings = numsToDelete.map(n => n.number);
      
      if (numberStrings.length > 0) {
        await storage.stampTestMessages(numberStrings.join(","));
      }

      const deleted = await storage.deleteSmsNumbersByIds(numberIds);

      const testNumbers = await storage.getSmsTestNumbers();
      for (const testEntry of testNumbers) {
        const entryNumbers = testEntry.numbers.split(",").map(n => n.trim()).filter(Boolean);
        const remaining = entryNumbers.filter(n => !numberStrings.includes(n));
        if (remaining.length === 0) {
          await storage.deleteSmsTestNumber(testEntry.id);
        } else if (remaining.length < entryNumbers.length) {
          await storage.updateSmsTestNumber(testEntry.id, {
            numbers: remaining.join(", "),
            quantity: remaining.length,
          });
        }
      }

      return res.json({ success: true, deleted });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete test numbers" });
    }
  });

  router.delete("/sms-test-numbers/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmsTestNumber(req.params.id as string);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete SMS test number" });
    }
  });

  router.post("/sms-ranges/:id/msg-limit", requireAdmin, async (req, res) => {
    try {
      const { limit } = req.body;
      if (limit === undefined || isNaN(Number(limit)) || Number(limit) < 0) {
        return res.status(400).json({ message: "Valid limit required (0 = unlimited)" });
      }
      const rangeId = req.params.id as string;
      await storage.setRangeMsgLimit(rangeId, Number(limit));
      // Enforce immediately BEFORE sending response so frontend sees updated data
      if (Number(limit) > 0) {
        try {
          const count = await storage.countMessagesByRange(rangeId);
          const range = await storage.getSmsRange(rangeId);
          console.log(`[limit] Immediate range check: ${range?.name} has ${count} msgs, limit=${limit}`);
          if (count >= Number(limit)) {
            await storage.enforceMessageLimits(rangeId, null);
          }
        } catch (enforceErr) {
          console.error('[limit] Immediate range enforce error:', enforceErr);
        }
      }
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to set range limit" });
    }
  });

  router.post("/sms-numbers/:id/msg-limit", requireAdmin, async (req, res) => {
    try {
      const { limit } = req.body;
      if (limit === undefined || isNaN(Number(limit)) || Number(limit) < 0) {
        return res.status(400).json({ message: "Valid limit required (0 = unlimited)" });
      }
      const numberId = req.params.id as string;
      await storage.setNumberMsgLimit(numberId, Number(limit));
      let wasDeleted = false;
      // Enforce immediately BEFORE sending response so frontend sees updated data
      if (Number(limit) > 0) {
        try {
          const num = await storage.getSmsNumber(numberId);
          if (num) {
            const count = await storage.countMessagesByNumber(num.number);
            console.log(`[limit] Immediate check: number ${num.number} has ${count} msgs, limit=${limit}`);
            if (count >= Number(limit)) {
              await storage.hardDeleteSmsNumber(numberId);
              console.log(`[limit] Number ${num.number} immediately hard deleted (${count}/${limit})`);
              wasDeleted = true;
            }
          }
        } catch (enforceErr) {
          console.error('[limit] Immediate enforce error:', enforceErr);
        }
      }
      return res.json({ success: true, deleted: wasDeleted });
    } catch (error) {
      res.status(500).json({ message: "Failed to set number limit" });
    }
  });

  router.get("/sms-ranges-summary", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const ranges = await storage.getSmsRanges();
      const allNumbers = await storage.getSmsNumbers();
      const summary = ranges.map((r) => ({
        ...r,
        totalNumbers: allNumbers.filter((n) => n.rangeId === r.id && !n.userId).length,
      }));
      return res.json(summary);
    } catch (error) {
      res.status(500).json({ message: "Failed to get ranges summary" });
    }
  });

  router.post("/sms-numbers/assign-agent-from-range", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const { rangeId, agentId, count } = req.body;
      if (!rangeId || !agentId || !count || count < 1) {
        return res.status(400).json({ message: "Range, agent, and count are required" });
      }
      const agent = await storage.getUser(agentId);
      if (!agent || (agent.role !== "agent" && agent.role !== "admin")) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const rangeNumbers = await storage.getSmsNumbersByRange(rangeId);
      const unassigned = rangeNumbers.filter((n) => !n.userId);
      if (unassigned.length === 0) {
        return res.status(400).json({ message: "No available numbers in this range" });
      }
      const toAssign = unassigned.slice(0, Math.min(Number(count), unassigned.length));
      for (const num of toAssign) {
        await storage.updateSmsNumber(num.id, { userId: agentId });
        await storage.recordNumberAssignment(agentId, num.number, rangeId, num.payout || "0.00", false);
      }
      return res.json({ success: true, assigned: toAssign.length, available: unassigned.length - toAssign.length });
    } catch (error) {
      res.status(500).json({ message: "Failed to assign numbers to agent" });
    }
  });
}
