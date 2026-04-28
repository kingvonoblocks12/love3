import type { Express, Request, Response, NextFunction } from "express";
import { Router } from "express";

import type { Server } from "http";
import { storage } from "./storage";
import {
  insertApiConnectionSchema,
  insertSmsProviderSchema,
  insertSmppGatewayUserSchema,
  insertSmppGatewayGroupSchema,
  insertHttpEndpointSchema,
  loginHistory,
  clients,
  apiKeys,
} from "@shared/schema";
import { z } from "zod";
import { reinitTelegramBot, sendTelegramNotification } from "./telegram-bot";
import { testSmppBind, testSmppSms, disconnectSmppSession, isProviderConnected } from "./smpp-service";
import multer from "multer";
import { db } from "./db";
import { executeJasminCommands } from "./jasmin-client";
import { eq, sql, and, gte, lte, desc } from "drizzle-orm";
import { registerAuthRoutes } from "./routes/auth";
import { registerUserRoutes } from "./routes/users";
import { registerDashboardRoutes } from "./routes/dashboard";
import { registerPhoneNumberRoutes } from "./routes/phone-numbers";
import { registerMessageRoutes } from "./routes/messages";
import { registerAdminRoutes } from "./routes/admin";
import { registerSmsRoutes } from "./routes/sms";
import { registerClientRoutes } from "./routes/clients";
import { registerAgentRoutes } from "./routes/agents";
import { registerSupportRoutes } from "./routes/support";
import { registerNewsRoutes } from "./routes/news";
import { registerAnnouncementRoutes } from "./routes/announcements";
import { registerDataCenterRoutes } from "./routes/data-center";
import { registerExternalDbRoutes } from "./routes/external-db";
import { registerWithdrawRequestRoutes } from "./routes/withdraw-requests";
import { registerPaymentWithdrawalRoutes } from "./routes/payment-withdrawals";
import { triggerHttpForwarding } from "./lib/http-forwarding";
import { registerSourceRoutes } from "./routes/sources";
import { registerWebhookRoutes } from "./routes/webhook";
import { registerHttpForwardingRoutes } from "./routes/http-forwarding";

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  return next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (user.role !== "admin" && user.role !== "tester") {
    return res.status(403).json({ message: "Admin access required" });
  }
  if (req.session.userRole !== user.role) {
    req.session.userRole = user.role;
  }
  return next();
}

async function requireAdminOrSubAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  return next();
}

function getEffectiveAdminId(user: { id: string; role: string; createdBy?: string | null }): string {
  if (user.role === "sub_admin" && user.createdBy) {
    return user.createdBy;
  }
  return user.id;
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, and WEBP image files are allowed"));
    }
  }
});



export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Seed data on startup
//  await storage.seedData();

  // Auth routes
  const authRouter = Router();
  registerAuthRoutes(authRouter);
  app.use("/api/auth", authRouter);

  // User management routes
  const userRouter = Router();
  registerUserRoutes(userRouter);
  app.use("/api", userRouter);

  // Dashboard, stats, and countries routes
  const dashboardRouter = Router();
  registerDashboardRoutes(dashboardRouter);
  app.use("/api", dashboardRouter);

  // Phone number management routes
  const phoneNumberRouter = Router();
  registerPhoneNumberRoutes(phoneNumberRouter);
  app.use("/api", phoneNumberRouter);

  // Message routes
  const messageRouter = Router();
  registerMessageRoutes(messageRouter);
  app.use("/api", messageRouter);

  // Admin routes (activation codes, API keys, number requests, settings summary)
  const adminRouter = Router();
  registerAdminRoutes(adminRouter);
  app.use("/api", adminRouter);

  // SMS routes (ranges, numbers, test numbers, tester dashboard)
  const smsRouter = Router();
  console.log("[routes.ts] before registerSmsRoutes");
  registerSmsRoutes(smsRouter);
  console.log("[routes.ts] after registerSmsRoutes");
  app.use("/api", smsRouter);
  console.log("[routes.ts] after app.use /api smsRouter");

  // Agent routes (agent requests, verify agent code)
  const agentRouter = Router();
  registerAgentRoutes(agentRouter);
  app.use("/api", agentRouter);

  // Client routes (agent only)
  const clientRouter = Router();
  registerClientRoutes(clientRouter);
  clientRouter.get("/balance", async (req, res) => {
    const clientApiKey = (req.query.apiKey as string) || (req.headers["x-api-key"] as string);
    if (!clientApiKey) return res.status(401).json({ error: "API key required" });
    const apiKeyRecord = await db.query.apiKeys.findFirst({
      where: eq(apiKeys.key, clientApiKey),
    });
    if (!apiKeyRecord || !apiKeyRecord.isActive) {
      return res.status(401).json({ error: "Invalid or inactive API key" });
    }
    return res.json({
      balance: 0, // TODO: implement balance logic
      currency: "EGP",
      client: {
        id: apiKeyRecord.id,
        name: apiKeyRecord.name || "Unknown",
      },
    });
  });
  app.use("/api", clientRouter);

  const supportRouter = Router();
  registerSupportRoutes(supportRouter);
  app.use("/api", supportRouter);

  // Data Center routes (admin panel)
  const dataCenterRouter = Router();
  registerDataCenterRoutes(dataCenterRouter);
  app.use("/api/data-center", dataCenterRouter);

  // External Database routes (admin only)
  const externalDbRouter = Router();
  registerExternalDbRoutes(externalDbRouter);
  app.use("/api", externalDbRouter);

  // Withdraw Requests + Audit Logs + Backfill routes
  const withdrawRouter = Router();
  registerWithdrawRequestRoutes(withdrawRouter);
  app.use("/api", withdrawRouter);

  // Payment Withdrawals routes
  const paymentWithdrawRouter = Router();
  registerPaymentWithdrawalRoutes(paymentWithdrawRouter);
  app.use("/api", paymentWithdrawRouter);

  const sourcesRouter = Router();
  registerSourceRoutes(sourcesRouter);
  app.use("/api", sourcesRouter);

  const webhookRouter = Router();
  registerWebhookRoutes(webhookRouter);
  app.use("/api", webhookRouter);

  const httpForwardingRouter = Router();
  registerHttpForwardingRoutes(httpForwardingRouter);
  app.use("/api/admin/http-forwarding", requireAdmin, httpForwardingRouter);

  // API Connections routes (admin only)
  app.get("/api/api-connections", requireAdmin, async (req, res) => {
    try {
      const connections = await storage.getApiConnections();
      return res.json(connections);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get API connections" });
    }
  });

  app.post("/api/api-connections", requireAdmin, async (req, res) => {
    try {
      const data = insertApiConnectionSchema.parse(req.body);
      const connection = await storage.createApiConnection({ ...data, autoFetch: true });
      if (connection.isActive) {
        const { startAutoFetch } = await import("./api-auto-fetch");
        startAutoFetch(connection);
      }
      return res.json(connection);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to create API connection" });
    }
  });

  app.post("/api/api-connections/:id/test", requireAdmin, async (req, res) => {
    try {
      const connection = await storage.getApiConnection(req.params.id as string);
      if (!connection) {
        return res.status(404).json({ message: "API connection not found" });
      }

      const diagnostics: { urlValid: boolean; tokenValid: boolean; dnsResolved: boolean; httpReachable: boolean; responseTime: number; [key: string]: unknown } = {
        urlValid: false,
        tokenValid: false,
        dnsResolved: false,
        httpReachable: false,
        responseTime: 0,
        statusCode: 0,
        contentType: "",
        responseSize: 0,
        headers: {},
        serverInfo: "",
      };

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(connection.apiUrl);
        diagnostics.urlValid = ['http:', 'https:'].includes(parsedUrl.protocol);
      } catch {
        diagnostics.urlValid = false;
        const updated = await storage.updateApiConnectionStatus(connection.id, 'error', 'Invalid URL format');
        return res.json({ status: 'error', message: 'Invalid URL format', connection: updated, diagnostics });
      }

      if (!diagnostics.urlValid) {
        const updated = await storage.updateApiConnectionStatus(connection.id, 'error', 'URL must use HTTP or HTTPS protocol');
        return res.json({ status: 'error', message: 'URL must use HTTP or HTTPS protocol', connection: updated, diagnostics });
      }

      diagnostics.tokenValid = !!(connection.apiToken && connection.apiToken.trim().length >= 5);
      if (!diagnostics.tokenValid) {
        const updated = await storage.updateApiConnectionStatus(connection.id, 'error', 'API token is too short or empty');
        return res.json({ status: 'error', message: 'API token is too short or empty', connection: updated, diagnostics });
      }

      diagnostics.sslValid = parsedUrl.protocol === 'https:';

      try {
        const { lookup } = await import('dns');
        const { promisify } = await import('util');
        const dnsLookup = promisify(lookup);
        await dnsLookup(parsedUrl.hostname);
        diagnostics.dnsResolved = true;
      } catch {
        diagnostics.dnsResolved = false;
      }

      try {
        const startTime = Date.now();
        let fetchUrl = connection.apiUrl;
        const testParsedUrl = new URL(fetchUrl);
        if (!testParsedUrl.searchParams.has('token')) {
          testParsedUrl.searchParams.set('token', connection.apiToken);
          fetchUrl = testParsedUrl.toString();
        }
        const response = await fetch(fetchUrl, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${connection.apiToken}`,
            'Accept': 'application/json',
          },
          signal: AbortSignal.timeout(15000),
        });
        diagnostics.responseTime = Date.now() - startTime;
        diagnostics.statusCode = response.status;
        diagnostics.contentType = response.headers.get('content-type') || '';
        diagnostics.httpReachable = true;

        const importantHeaders: Record<string, string> = {};
        const headerKeys = ['server', 'x-powered-by', 'x-request-id', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'content-type', 'content-length', 'date', 'cache-control', 'access-control-allow-origin'];
        for (const key of headerKeys) {
          const val = response.headers.get(key);
          if (val) importantHeaders[key] = val;
        }
        diagnostics.headers = importantHeaders;
        diagnostics.serverInfo = response.headers.get('server') || response.headers.get('x-powered-by') || '';

        const bodyText = await response.text();
        diagnostics.responseSize = bodyText.length;

        if (response.ok) {
          const updated = await storage.updateApiConnectionStatus(connection.id, 'online');
          return res.json({ status: 'online', message: `Connected successfully (${diagnostics.responseTime}ms)`, connection: updated, diagnostics });
        } else {
          const updated = await storage.updateApiConnectionStatus(connection.id, 'error', `HTTP ${response.status}: ${bodyText.substring(0, 200)}`);
          return res.json({ status: 'error', message: `HTTP ${response.status}: ${bodyText.substring(0, 100)}`, connection: updated, diagnostics });
        }
      } catch (fetchError: unknown) {
        const fe = fetchError as any;
        const errorMessage = fe.message || 'Connection failed';
        const updated = await storage.updateApiConnectionStatus(connection.id, 'error', errorMessage);
        return res.json({ status: 'error', message: errorMessage, connection: updated, diagnostics });
      }
    } catch (error: any) {
      res.status(500).json({ message: "Failed to test API connection" });
    }
  });

  app.post("/api/api-connections/:id/fetch-data", requireAdmin, async (req, res) => {
    try {
      const connection = await storage.getApiConnection(req.params.id as string);
      if (!connection) {
        return res.status(404).json({ message: "API connection not found" });
      }

      // Thorough URL validation
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(connection.apiUrl);
      } catch {
        return res.json({ success: false, message: 'Invalid URL format', recordsAdded: 0 });
      }

      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return res.json({ success: false, message: 'URL must use HTTP or HTTPS', recordsAdded: 0 });
      }

      if (!connection.apiToken || connection.apiToken.trim().length < 5) {
        return res.json({ success: false, message: 'API token too short or empty', recordsAdded: 0 });
      }

      try {
        const headers: Record<string, string> = {
          'Accept': 'application/json',
        };
        if (connection.apiToken && connection.apiToken.trim().length > 0) {
          headers['Authorization'] = `Bearer ${connection.apiToken}`;
        }

        let fetchUrl = connection.apiUrl;
        try {
          const fetchParsedUrl = new URL(fetchUrl);
          if (connection.apiToken && !fetchParsedUrl.searchParams.has('token')) {
            fetchParsedUrl.searchParams.set('token', connection.apiToken);
            fetchUrl = fetchParsedUrl.toString();
          }
        } catch {}

        const response = await fetch(fetchUrl, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(15000),
        });

        const statusCode = response.status;
        const responseContentType = response.headers.get('content-type') || '';
        const responseText = await response.text();

        if (!response.ok) {
          await storage.updateApiConnectionStatus(connection.id, 'error', `HTTP ${statusCode}`);
          return res.json({
            success: false,
            message: `API returned HTTP ${statusCode}`,
            recordsAdded: 0,
            httpStatus: statusCode,
            contentType: responseContentType,
            rawPreview: responseText.substring(0, 3000),
          });
        }

        await storage.updateApiConnectionStatus(connection.id, 'online');

        let data: unknown;
        try {
          data = JSON.parse(responseText);
        } catch {
          return res.json({
            success: true,
            message: 'API connected successfully but response is not JSON',
            recordsAdded: 0,
            httpStatus: statusCode,
            contentType: responseContentType,
            rawPreview: responseText.substring(0, 3000),
            responseType: 'text',
          });
        }

        let records: Record<string, unknown>[] = [];
        let recordsSource = 'root';

        if (Array.isArray(data)) {
          records = data;
          recordsSource = 'root array';
        } else if (data && typeof data === 'object') {
          const allKeys = Object.keys(data);
          for (const key of allKeys) {
            if (Array.isArray((data as any)[key]) && (data as any)[key].length > 0) {
              records = (data as any)[key];
              recordsSource = `"${key}" field`;
              break;
            }
          }
          if (records.length === 0) {
            records = [data as Record<string, unknown>];
            recordsSource = 'single object';
          }
        }

        const allFieldNames = new Set<string>();
        const fieldTypes: Record<string, Set<string>> = {};
        for (const record of records.slice(0, 50)) {
          if (record && typeof record === 'object' && !Array.isArray(record)) {
            for (const [key, value] of Object.entries(record)) {
              allFieldNames.add(key);
              if (!fieldTypes[key]) fieldTypes[key] = new Set();
              fieldTypes[key].add(value === null ? 'null' : typeof value);
            }
          }
        }

        const dataStructure = {
          responseType: Array.isArray(data) ? 'Array' : typeof data,
          recordsSource,
          totalRecords: records.length,
          fields: Array.from(allFieldNames).map(name => ({
            name,
            types: Array.from(fieldTypes[name] || []),
          })),
          totalFields: allFieldNames.size,
          sampleRecords: records.slice(0, 3),
        };

        let addedCount = 0;
        let skippedCount = 0;
        let latestRecordDate = '';
        const numberFields = ['num', 'number', 'phone', 'phoneNumber', 'phone_number', 'to', 'dest', 'destination', 'mobile', 'msisdn', 'recipient', 'tel'];
        const senderFields = ['cllr', 'cli', 'sender', 'caller', 'from', 'senderId', 'sender_id', 'source', 'originator', 'src'];
        const messageFields = ['sms', 'content', 'message', 'text', 'body', 'msg', 'sms_text', 'sms_content', 'sms_body'];
        const countryFields = ['country', 'range', 'region', 'countryCode', 'country_code', 'mcc'];
        const dateFields = ['dt', 'date', 'time', 'datetime', 'timestamp', 'created_at', 'createdAt', 'sent_at', 'sentAt'];
        const findFieldValue = (item: Record<string, unknown>, fieldNames: string[]): string => {
          for (const field of fieldNames) {
            if (item[field] !== undefined && item[field] !== null && item[field] !== '') {
              return String(item[field]);
            }
          }
          return '';
        };

        const existingMessages = await storage.getMessages();
        const existingCountMap = new Map<string, number>();
        for (const m of existingMessages) {
          if (m.provider === connection.name && m.type === 'API') {
            const timeStr = m.time ? new Date(m.time).toISOString() : '';
            const key = `${m.number}|${m.cllr}|${(m.content || '').substring(0, 100)}|${timeStr}`;
            existingCountMap.set(key, (existingCountMap.get(key) || 0) + 1);
          }
        }

        const incomingByKey = new Map<string, Array<{
          destNumber: string;
          cllr: string;
          smsContent: string;
          country: string;
          messageTime: Date | undefined;
        }>>();

        for (const item of records) {
          if (!item || typeof item !== 'object') continue;
          const number = findFieldValue(item, numberFields);
          const cllr = findFieldValue(item, senderFields);
          const smsContent = findFieldValue(item, messageFields);
          const country = findFieldValue(item, countryFields) || connection.name;
          const dateStr = findFieldValue(item, dateFields);

          if (dateStr && dateStr > latestRecordDate) {
            latestRecordDate = dateStr;
          }

          if (number || smsContent) {
            let messageTime: Date | undefined;
            if (dateStr) {
              const parsed = new Date(dateStr);
              if (!isNaN(parsed.getTime())) {
                messageTime = parsed;
              }
            }

            const destNumber = number || 'unknown';
            const dedupKey = `${destNumber}|${cllr || 'API'}|${(smsContent || '').substring(0, 100)}|${messageTime ? messageTime.toISOString() : ''}`;
            if (!incomingByKey.has(dedupKey)) {
              incomingByKey.set(dedupKey, []);
            }
            incomingByKey.get(dedupKey)!.push({ destNumber, cllr: cllr || 'API', smsContent, country, messageTime });
          }
        }

        for (const [dedupKey, incomingRecords] of Array.from(incomingByKey)) {
          const existingCount = existingCountMap.get(dedupKey) || 0;
          const needToAdd = incomingRecords.length - existingCount;

          if (needToAdd <= 0) {
            skippedCount += incomingRecords.length;
            continue;
          }

          skippedCount += existingCount;
          const recordsToAdd = incomingRecords.slice(0, needToAdd);
          for (const rec of recordsToAdd) {
            try {
              const numInfo = await storage.getNumberRegistrationInfo(rec.destNumber);
              const receivedAt = rec.messageTime || new Date();

              const msg = await storage.createMessage({
                country: rec.country,
                number: rec.destNumber,
                cllr: rec.cllr,
                content: rec.smsContent || null,
                time: receivedAt,
                payout: numInfo?.payout || '0.00',
                clientPayout: numInfo?.clientPayout || '0.00',
                provider: connection.name,
                type: 'API',
                userId: numInfo?.userId || null,
                range: numInfo?.rangeName || null,
                clientName: numInfo?.clientName || null,
                agentName: numInfo?.agentName || null,
              });

              try {
                const ownership = await storage.resolveMessageOwnership(rec.destNumber, receivedAt);
                await storage.createMessageOwnership({
                  messageId: msg.id,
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
                console.log(`[limit] auto-fetch calling enforceMessageLimits: rangeId=${ownership.rangeId} number=${rec.destNumber}`);
                storage.enforceMessageLimits(ownership.rangeId, rec.destNumber).catch((err) => { console.error('[limit] auto-fetch enforce error:', err); });
                if (ownership.agentId) {
                  setImmediate(() => triggerHttpForwarding(ownership.agentId!, {
                    message_id: msg.id,
                    number: msg.number,
                    cli: msg.cllr,
                    content: msg.content,
                    received_at: msg.time,
                    range: msg.range,
                    provider: msg.provider,
                  }));
                }
              } catch (ownershipErr) {
                console.error(`[ownership] Failed to record ownership for message ${msg.id}:`, ownershipErr);
              }

              addedCount++;
            } catch (insertErr) {
              // skip errors
            }
          }
        }

        if (addedCount > 0 || latestRecordDate) {
          try {
            await storage.updateApiConnectionFetchInfo(
              connection.id,
              latestRecordDate || connection.lastFetchedRecordDate || '',
              addedCount
            );
          } catch {}
        }

        const rawPreviewData = typeof data === 'object'
          ? JSON.stringify(data, null, 2).substring(0, 5000)
          : String(data).substring(0, 5000);

        return res.json({
          success: true,
          message: addedCount > 0
            ? `Fetched ${addedCount} new record(s) from ${records.length} total${skippedCount > 0 ? ` (${skippedCount} duplicates skipped)` : ''}`
            : (skippedCount > 0
              ? `All ${records.length} record(s) already exist - no new data`
              : `Connected successfully - found ${records.length} record(s) in response`),
          recordsAdded: addedCount,
          skippedDuplicates: skippedCount,
          totalInResponse: records.length,
          httpStatus: statusCode,
          contentType: responseContentType,
          dataStructure,
          rawPreview: rawPreviewData,
        });
      } catch (fetchError: unknown) {
        const fe2 = fetchError as any;
        const errorMessage = fe2.name === 'TimeoutError'
          ? 'Connection timed out (15s)'
          : (fe2.cause?.code === 'ENOTFOUND'
            ? `DNS resolution failed: ${fe2.cause.hostname}`
            : (fe2.message || 'Connection failed'));
        await storage.updateApiConnectionStatus(connection.id, 'error', errorMessage);
        return res.json({ success: false, message: errorMessage, recordsAdded: 0 });
      }
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch data from API" });
    }
  });

  app.patch("/api/api-connections/:id/toggle", requireAdmin, async (req, res) => {
    try {
      const { isActive } = req.body;
      const updated = await storage.updateApiConnectionActive(req.params.id as string, isActive);
      const { restartAutoFetch, stopAutoFetch } = await import("./api-auto-fetch");
      if (!isActive) {
        stopAutoFetch(req.params.id as string);
      } else {
        restartAutoFetch(req.params.id as string);
      }
      return res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update API connection" });
    }
  });

  app.post("/api/api-connections/:id/restart-auto-fetch", requireAdmin, async (req, res) => {
    try {
      const conn = await storage.getApiConnection(req.params.id as string);
      if (!conn) return res.status(404).json({ message: "Connection not found" });
      if (!conn.isActive) return res.status(400).json({ message: "Connection is not active" });
      const { restartAutoFetch } = await import("./api-auto-fetch");
      await restartAutoFetch(req.params.id as string);
      // Clear last error so UI reflects clean state
      await storage.updateApiConnectionStatus(req.params.id as string, "online");
      const updated = await storage.getApiConnection(req.params.id as string);
      return res.json({ success: true, connection: updated });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to restart auto-fetch" });
    }
  });

  app.patch("/api/api-connections/:id/auto-fetch", requireAdmin, async (req, res) => {
    try {
      const { autoFetch, fetchIntervalSeconds } = req.body;
      const updated = await storage.updateApiConnectionAutoFetch(
        req.params.id as string,
        autoFetch,
        fetchIntervalSeconds
      );
      const { restartAutoFetch, stopAutoFetch } = await import("./api-auto-fetch");
      if (autoFetch && updated.isActive) {
        await restartAutoFetch(req.params.id as string);
      } else {
        stopAutoFetch(req.params.id as string);
      }
      return res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update auto-fetch settings" });
    }
  });

  app.patch("/api/api-connections/:id", requireAdmin, async (req, res) => {
    try {
      const { name, apiToken, apiUrl, isActive, autoFetch, fetchIntervalSeconds } = req.body;
      if (!name || !apiToken || !apiUrl) {
        return res.status(400).json({ message: "All fields are required" });
      }
      const updated = await storage.updateApiConnection(req.params.id as string, {
        name, apiToken, apiUrl,
        ...(isActive !== undefined && { isActive }),
        ...(autoFetch !== undefined && { autoFetch }),
        ...(fetchIntervalSeconds !== undefined && { fetchIntervalSeconds: Number(fetchIntervalSeconds) }),
      });
      return res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update API connection" });
    }
  });

  app.delete("/api/api-connections/:id", requireAdmin, async (req, res) => {
    try {
      const { stopAutoFetch } = await import("./api-auto-fetch");
      stopAutoFetch(req.params.id as string);
      await storage.deleteApiConnection(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete API connection" });
    }
  });

  app.post("/api/api-connections/:id/send-test-batch", requireAdmin, async (req, res) => {
    try {
      const conn = await storage.getApiConnection(req.params.id as string);
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      const count = Math.min(Math.max(parseInt(req.body.count || "500", 10), 1), 1000);

      // Get first active provider to link test messages to
      const providers = await storage.getHttpIncomingProviders();
      const provider = providers.find(p => p.isActive) || providers[0];
      if (!provider) {
        return res.status(400).json({ success: false, message: "No HTTP incoming provider found. Please create one first." });
      }

      const senderCountries = ["SA", "EG", "AE", "KW", "QA", "BH", "OM", "JO", "IQ", "LB"];
      const sampleTexts = [
        "Your OTP is 123456",
        "Verification code: 789012",
        "Your activation code is 456789",
        "رمز التحقق الخاص بك: 112233",
        "Your one-time password: 334455",
        "Security code: 667788",
        "Code de vérification: 998877",
        "Your login code: 445566",
        "رمز الدخول: 223344",
        "Confirmation code: 556677",
      ];

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < count; i++) {
        try {
          const country = senderCountries[i % senderCountries.length];
          const senderNum = `+${Math.floor(Math.random() * 9000000000) + 1000000000}`;
          const destNum = `+${Math.floor(Math.random() * 9000000000) + 1000000000}`;
          const text = sampleTexts[i % sampleTexts.length];
          const uniqueId = `test-${Date.now()}-${i}`;

          let numInfo = null;
          try { numInfo = await storage.getNumberRegistrationInfo(destNum); } catch {}

          await storage.createHttpIncomingMessage({
            providerId: provider.id,
            providerName: provider.name,
            senderIp: "127.0.0.1",
            cli: senderNum,
            messageContent: text,
            uniqueId,
            isDuplicate: false,
            rawBody: JSON.stringify({ from: senderNum, to: destNum, message: text, country }),
          });

          const httpMsg = await storage.createMessage({
            country,
            number: destNum,
            cllr: senderNum,
            content: text,
            provider: provider.name,
            type: "HTTP",
            cause: "Success",
            ip: "127.0.0.1",
            payout: numInfo?.payout || "0.00",
            clientPayout: numInfo?.clientPayout || "0.00",
            range: numInfo?.rangeName || null,
            userId: numInfo?.userId || null,
            clientName: numInfo?.clientName || null,
            agentName: numInfo?.agentName || null,
          });

          try {
            const receivedAt = new Date();
            const ownership = await storage.resolveMessageOwnership(destNum, receivedAt);
            await storage.createMessageOwnership({
              messageId: httpMsg.id,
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
            if (ownership.agentId) {
              setImmediate(() => triggerHttpForwarding(ownership.agentId!, {
                message_id: httpMsg.id,
                number: httpMsg.number,
                cli: httpMsg.cllr,
                content: httpMsg.content,
                received_at: httpMsg.time,
                range: httpMsg.range,
                provider: httpMsg.provider,
              }));
            }
          } catch {}

          await storage.incrementProviderReceived(provider.id, "127.0.0.1");
          successCount++;
        } catch {
          failCount++;
        }
      }

      return res.json({ success: true, sent: successCount, failed: failCount, provider: provider.name });
    } catch (error: any) {
      console.error("send-test-batch error:", error);
      return res.status(500).json({ success: false, message: "Failed to send test batch" });
    }
  });

  // SMS Providers routes
  app.get("/api/sms-providers", requireAdmin, async (req, res) => {
    try {
      const providers = await storage.getSmsProviders();
      return res.json(providers);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get SMS providers" });
    }
  });

  app.post("/api/sms-providers", requireAdmin, async (req, res) => {
    try {
      const data = insertSmsProviderSchema.parse(req.body);
      const provider = await storage.createSmsProvider(data);
      return res.json(provider);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create SMS provider" });
    }
  });

  app.patch("/api/sms-providers/:id", requireAdmin, async (req, res) => {
    try {
      const data = insertSmsProviderSchema.partial().parse(req.body);
      const provider = await storage.updateSmsProvider(req.params.id as string, data);
      return res.json(provider);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update SMS provider" });
    }
  });

  app.delete("/api/sms-providers/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmsProvider(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete SMS provider" });
    }
  });

  app.post("/api/sms-providers/:id/toggle", requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getSmsProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });
      const updated = await storage.updateSmsProvider(req.params.id as string, { isActive: !provider.isActive } as any);
      await storage.createSmppLog({
        providerId: req.params.id as string,
        eventType: updated.isActive ? "activated" : "deactivated",
        status: updated.isActive ? "active" : "inactive",
        details: `Provider ${provider.providerName} ${updated.isActive ? "activated" : "deactivated"}`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: "Failed to toggle provider" });
    }
  });

  app.post("/api/sms-providers/:id/test-bind", requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getSmsProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });
      
      const hasSmppConfig = provider.smppHost && provider.smppPort;
      
      if (!hasSmppConfig) {
        await storage.createSmppLog({
          providerId: req.params.id as string,
          eventType: "test_bind",
          status: "failed",
          details: "Missing SMPP configuration (host or port)",
        });
        return res.json({ 
          success: false, 
          message: "Missing SMPP configuration. Please configure Host and Port.",
          status: "failed" 
        });
      }

      await storage.updateSmsProvider(req.params.id as string, { 
        bindStatus: "connecting",
        lastBindAt: new Date(),
      } as any);

      await storage.createSmppLog({
        providerId: req.params.id as string,
        eventType: "test_bind",
        status: "attempting",
        details: `Connecting to ${provider.smppHost}:${provider.smppPort}${provider.systemId ? ` as ${provider.systemId}` : ''} (${provider.bindType || 'transceiver'})`,
      });

      const result = await testSmppBind({
        host: provider.smppHost!,
        port: provider.smppPort || "2775",
        systemId: provider.systemId || undefined,
        password: provider.smscPassword || undefined,
        bindType: provider.bindType || "transceiver",
        systemType: provider.systemType || undefined,
        interfaceVersion: provider.interfaceVersion || undefined,
        providerId: req.params.id as string,
      });

      if (result.success) {
        await storage.updateSmsProvider(req.params.id as string, { 
          bindStatus: "connected",
          lastErrorMessage: "",
        } as any);
        await storage.createSmppLog({
          providerId: req.params.id as string,
          eventType: "bind_success",
          status: "connected",
          details: `Successfully bound to ${provider.smppHost}:${provider.smppPort} | Server ID: ${result.details.serverSystemId || 'N/A'} | Connect: ${result.details.connectTime}ms | Bind: ${result.details.bindTime}ms`,
        });
      } else {
        await storage.updateSmsProvider(req.params.id as string, { 
          bindStatus: "failed",
          lastErrorMessage: result.message,
        } as any);
        await storage.createSmppLog({
          providerId: req.params.id as string,
          eventType: "bind_failed",
          status: "failed",
          details: result.message,
        });
      }

      return res.json(result);
    } catch (error: any) {
      const er = error as any;
      return res.status(500).json({ success: false, status: "error", message: er.message || "Failed to test bind", details: {} });
    }
  });

  const testSmsSchema = z.object({
    destination: z.string().min(1, "Destination is required"),
    message: z.string().min(1, "Message is required"),
    senderId: z.string().optional().default(""),
  });

  app.post("/api/sms-providers/:id/test-sms", requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getSmsProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });

      const parsed = testSmsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const { destination, message, senderId } = parsed.data;

      if (!provider.smppHost) {
        return res.json({
          success: false,
          message: "Missing SMPP configuration. Configure Host first.",
          status: "failed",
        });
      }

      const result = await testSmppSms({
        host: provider.smppHost,
        port: provider.smppPort || "2775",
        systemId: provider.systemId || undefined,
        password: provider.smscPassword || undefined,
        bindType: provider.bindType || "transceiver",
        systemType: provider.systemType || undefined,
        interfaceVersion: provider.interfaceVersion || undefined,
        destination,
        message,
        senderId: senderId || provider.senderIds?.split(",")[0] || "TEST",
        providerId: req.params.id as string,
      });

      await storage.createSmppLog({
        providerId: req.params.id as string,
        eventType: "test_sms",
        direction: "outgoing",
        sourceAddr: senderId || provider.senderIds?.split(",")[0] || "TEST",
        destAddr: destination,
        messageContent: message,
        status: result.success ? "submitted" : "failed",
        messageId: result.messageId || undefined,
        details: result.message,
      });

      if (result.success) {
        await storage.updateSmsProvider(req.params.id as string, {
          totalSent: (provider.totalSent || 0) + 1,
        } as any);
      } else {
        await storage.updateSmsProvider(req.params.id as string, {
          totalFailed: (provider.totalFailed || 0) + 1,
        } as any);
      }

      return res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || "Failed to send test SMS" });
    }
  });

  app.post("/api/sms-providers/:id/disconnect", requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getSmsProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });

      const wasConnected = disconnectSmppSession(req.params.id as string);

      await storage.updateSmsProvider(req.params.id as string, {
        bindStatus: "disconnected",
        lastErrorMessage: "",
      } as any);

      await storage.createSmppLog({
        providerId: req.params.id as string,
        eventType: "unbind",
        status: "disconnected",
        details: wasConnected 
          ? `Provider ${provider.providerName} disconnected (active session closed)`
          : `Provider ${provider.providerName} status reset (no active session)`,
      });

      return res.json({ success: true, message: wasConnected ? "Provider disconnected" : "Provider status reset" });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to disconnect provider" });
    }
  });

  app.get("/api/sms-providers/:id/connection-status", requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getSmsProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });

      const connected = isProviderConnected(req.params.id as string);
      return res.json({
        providerId: req.params.id as string,
        providerName: provider.providerName,
        isConnected: connected,
        bindStatus: connected ? "connected" : (provider.bindStatus || "disconnected"),
        lastError: provider.lastErrorMessage || null,
        smppHost: provider.smppHost || null,
        smppPort: provider.smppPort || null,
        systemId: provider.systemId || null,
        bindType: provider.bindType || "transceiver",
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get connection status" });
    }
  });

  app.get("/api/smpp-logs", requireAdmin, async (req, res) => {
    try {
      const { providerId, limit } = req.query;
      const logs = await storage.getSmppLogs(
        providerId as string | undefined,
        limit ? parseInt(limit as string) : 100
      );
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get SMPP logs" });
    }
  });

  app.delete("/api/smpp-logs", requireAdmin, async (req, res) => {
    try {
      const { providerId } = req.query;
      await storage.clearSmppLogs(providerId as string | undefined);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to clear SMPP logs" });
    }
  });

  // SMPP Gateway Users routes
  app.get("/api/smpp-gateway-users", requireAuth, requireAdmin, async (req, res) => {
    try {
      const users = await storage.getSmppGatewayUsers();
      return res.json(users);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get gateway users" });
    }
  });

  app.post("/api/smpp-gateway-users", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = insertSmppGatewayUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }

      if (parsed.data.providerId === "") parsed.data.providerId = undefined;
      if (parsed.data.groupId === "") parsed.data.groupId = undefined;

      const user = await storage.createSmppGatewayUser(parsed.data);

      // Respond immediately - sync Jasmin in background
      res.json(user);

      // Async Jasmin sync (non-blocking)
      setImmediate(async () => {
        try {
          const jasminGid = user.groupId || "defaultg";
          const jasminUid = user.username;

          // Ensure group exists first
          await executeJasminCommands([
            "group -a",
            `gid ${jasminGid}`,
            "ok",
            "persist"
          ]);

          // Add User with uid + gid (required by Jasmin)
          await executeJasminCommands([
            "user -a",
            `uid ${jasminUid}`,
            `gid ${jasminGid}`,
            `username ${user.username}`,
            `password ${user.password}`,
            `smpps_cred quota max_bindings ${user.maxBinds || 10}`,
            "ok",
            "persist"
          ]);
          console.log(`[Jasmin] User ${user.username} synced successfully`);
        } catch (e) {
          console.error("Jasmin Sync Error:", e);
        }
      });

      return;
    } catch (error: any) {
      console.error("[SMPP] Failed to create gateway user. Body:", req.body, "Error:", error);
      res.status(500).json({ message: "Failed to create gateway user: " + error.message });
    }
  });

  app.patch("/api/smpp-gateway-users/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      if (req.body.providerId === "") req.body.providerId = undefined;
      if (req.body.groupId === "") req.body.groupId = undefined;
      
      const user = await storage.updateSmppGatewayUser(req.params.id as string, req.body);

      // Respond immediately - sync Jasmin in background
      res.json(user);

      // Async Jasmin sync (non-blocking)
      setImmediate(async () => {
        try {
          const jasminGid = user.groupId || "defaultg";
          const jasminUid = user.username;
          await executeJasminCommands([
            `user -u ${jasminUid}`,
            `password ${user.password}`,
            `gid ${jasminGid}`,
            `smpps_cred quota max_bindings ${user.maxBinds || 10}`,
            "ok",
            "persist"
          ]);
          console.log(`[Jasmin] User ${user.username} updated in Jasmin`);
        } catch (e) {
          console.error("Jasmin Sync Error on update:", e);
        }
      });

      return;
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update gateway user" });
    }
  });

  app.delete("/api/smpp-gateway-users/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmppGatewayUser(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete gateway user" });
    }
  });

  // SMPP Gateway Groups routes
  app.get("/api/smpp-gateway-groups", requireAuth, requireAdmin, async (req, res) => {
    try {
      const groups = await storage.getSmppGatewayGroups();
      return res.json(groups);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get gateway groups" });
    }
  });

  app.post("/api/smpp-gateway-groups", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = insertSmppGatewayGroupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const group = await storage.createSmppGatewayGroup(parsed.data);
      return res.json(group);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create gateway group" });
    }
  });

  app.patch("/api/smpp-gateway-groups/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const group = await storage.updateSmppGatewayGroup(req.params.id as string, req.body);
      return res.json(group);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update gateway group" });
    }
  });

  app.delete("/api/smpp-gateway-groups/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmppGatewayGroup(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete gateway group" });
    }
  });

  // SMPP HTTP API Keys routes
  app.get("/api/smpp-http-api-keys", requireAuth, requireAdmin, async (req, res) => {
    try {
      const keys = await storage.getSmppHttpApiKeys();
      return res.json(keys);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get HTTP API keys" });
    }
  });

  const createApiKeySchema = z.object({
    name: z.string().min(1, "Name is required"),
    gatewayUserId: z.string().nullable().optional(),
    providerId: z.string().nullable().optional(),
    rateLimit: z.number().min(1).max(1000).optional().default(10),
    allowedIps: z.string().optional().default(""),
  });

  app.post("/api/smpp-http-api-keys", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = createApiKeySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const crypto = await import("crypto");
      const apiKey = "smpp_" + crypto.randomBytes(16).toString("hex");
      const apiSecret = crypto.randomBytes(32).toString("hex");
      const key = await storage.createSmppHttpApiKey({ ...parsed.data, apiKey, apiSecret });
      return res.json(key);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create HTTP API key" });
    }
  });

  app.patch("/api/smpp-http-api-keys/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const key = await storage.updateSmppHttpApiKey(req.params.id as string, req.body);
      return res.json(key);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update HTTP API key" });
    }
  });

  app.delete("/api/smpp-http-api-keys/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.deleteSmppHttpApiKey(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete HTTP API key" });
    }
  });

  // SMPP DLR Reports routes
  app.get("/api/smpp-dlr-reports", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { providerId, limit } = req.query;
      const reports = await storage.getSmppDlrReports(
        providerId as string | undefined,
        limit ? parseInt(limit as string) : 200
      );
      return res.json(reports);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get DLR reports" });
    }
  });

  app.delete("/api/smpp-dlr-reports", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { providerId } = req.query;
      await storage.clearSmppDlrReports(providerId as string | undefined);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to clear DLR reports" });
    }
  });

  const httpSmsSchema = z.object({
    to: z.string().min(1, "Destination number is required").max(20),
    message: z.string().min(1, "Message is required").max(1600),
    sender_id: z.string().max(15).optional(),
    encoding: z.enum(["gsm", "unicode", "auto"]).optional().default("auto"),
  });

  app.post("/api/v1/sms/send", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing or invalid API key" });
      }
      const apiKeyValue = authHeader.substring(7);
      const apiKeyRecord = await storage.getSmppHttpApiKeyByKey(apiKeyValue);
      if (!apiKeyRecord || !apiKeyRecord.isActive) {
        return res.status(401).json({ error: "Invalid or inactive API key" });
      }

      if (apiKeyRecord.allowedIps) {
        const clientIp = req.ip || (req.socket as any).remoteAddress || "";
        const allowedIps = apiKeyRecord.allowedIps.split(",").map(ip => ip.trim());
        if (allowedIps.length > 0 && allowedIps[0] !== "" && !allowedIps.includes(clientIp)) {
          return res.status(403).json({ error: "IP not allowed" });
        }
      }

      const parsed = httpSmsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const { to, message, sender_id } = parsed.data;

      const providerId = apiKeyRecord.providerId;
      if (!providerId) {
        return res.status(400).json({ error: "No provider linked to this API key" });
      }

      const provider = await storage.getSmsProvider(providerId);
      if (!provider || !provider.isActive) {
        return res.status(400).json({ error: "Provider not available" });
      }

      const result = await testSmppSms({
        host: provider.smppHost || "",
        port: provider.smppPort || "2775",
        systemId: provider.systemId || "",
        password: provider.smscPassword || "",
        bindType: provider.bindType || "transceiver",
        systemType: provider.systemType || undefined,
        interfaceVersion: provider.interfaceVersion || undefined,
        destination: to,
        message: message,
        senderId: sender_id || provider.senderIds?.split(",")[0] || "Express sms",
        providerId: providerId,
      });

      await storage.updateSmppHttpApiKey(apiKeyRecord.id, {
        totalRequests: (apiKeyRecord.totalRequests || 0) + 1,
        lastUsedAt: new Date(),
      } as any);

      if (result.success) {
        await storage.createSmppLog({
          providerId,
          eventType: "api_sms",
          direction: "outgoing",
          sourceAddr: sender_id || provider.senderIds?.split(",")[0] || "Express sms",
          destAddr: to,
          messageContent: message,
          status: "submitted",
          messageId: result.messageId || "",
          details: `SMS sent via HTTP API (key: ${apiKeyRecord.name})`,
        });
        return res.json({ success: true, message_id: result.messageId, status: "submitted" });
      } else {
        res.json({ success: false, error: result.message, status: result.status });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // News routes
  const newsRouter = Router();
  registerNewsRoutes(newsRouter);
  app.use("/api", newsRouter);

  // Announcements routes
  const announcementsRouter = Router();
  registerAnnouncementRoutes(announcementsRouter);
  app.use("/api", announcementsRouter);

  // Telegram Bot Config Routes
  app.get("/api/telegram-bot-config", requireAuth, async (req, res) => {
    try {
      const config = await storage.getTelegramBotConfig();
      return res.json(config || null);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get Telegram bot config" });
    }
  });

  app.post("/api/telegram-bot-config", requireAdmin, async (req, res) => {
    try {
      const config = await storage.saveTelegramBotConfig(req.body);
      
      // Reinitialize the Telegram bot with new config
      reinitTelegramBot().catch(err => {
        console.error("Failed to reinit Telegram bot:", err);
      });
      
      return res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to save Telegram bot config" });
    }
  });

  // Payment Methods Routes
  app.get("/api/payment-methods", requireAuth, async (req, res) => {
    try {
      const methods = await storage.getPaymentMethods();
      return res.json(methods);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get payment methods" });
    }
  });

  app.post("/api/payment-methods", requireAdmin, async (req, res) => {
    try {
      const method = await storage.createPaymentMethod(req.body);
      return res.json(method);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create payment method" });
    }
  });

  app.put("/api/payment-methods/:id", requireAdmin, async (req, res) => {
    try {
      const method = await storage.updatePaymentMethod(req.params.id as string, req.body);
      return res.json(method);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update payment method" });
    }
  });

  app.patch("/api/payment-methods/:id/toggle", requireAdmin, async (req, res) => {
    try {
      const method = await storage.togglePaymentMethodActive(req.params.id as string, req.body.isActive);
      return res.json(method);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to toggle payment method" });
    }
  });

  app.delete("/api/payment-methods/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deletePaymentMethod(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete payment method" });
    }
  });

  // ─── Notifications Unread Count ─────────────────────────────────────────────
  app.get("/api/notifications/unread", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.session.userId as string;
      const sessionUser = await storage.getUser(userId);
      if (!sessionUser) {
        return res.status(401).json({ total: 0, breakdown: {}, timestamp: Date.now() });
      }

      const isAdmin = sessionUser.role === "admin" || sessionUser.role === "sub_admin" || sessionUser.role === "tester";
      const isAgent = sessionUser.role === "agent";
      const isClient = sessionUser.role === "client";

      const breakdown: Record<string, number> = {};
      let total = 0;
      const recentSmsMessages: { id: string; number: string; cllr: string; content: string; time: string; cause: string }[] = [];

      // Pending credit requests
      if (isAdmin) {
        const allCredits = await storage.getCreditRequests();
        const pending = allCredits.filter((c) => c.status === "pending").length;
        if (pending > 0) { breakdown["creditRequests"] = pending; total += pending; }
      } else {
        const userCredits = await storage.getCreditRequestsByUser(userId);
        const pending = userCredits.filter((c) => c.status === "pending").length;
        if (pending > 0) { breakdown["creditRequests"] = pending; total += pending; }
      }

      // New HTTP incoming messages (admin only — last 2 hours)
      if (isAdmin) {
        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        const incoming = await storage.getHttpIncomingMessages({ limit: 500 });
        const recent = incoming.filter((m) => m.createdAt && new Date(m.createdAt) > new Date(twoHoursAgo) && !m.isDuplicate);
        if (recent.length > 0) { breakdown["httpIncoming"] = recent.length; total += recent.length; }
      }

      // New SMS CDR messages (last 30 minutes) — filtered per role
      try {
        const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
        let recentSms: Awaited<ReturnType<typeof storage.getMessages>> = [];

        if (isAdmin) {
          const allSms = await storage.getMessages();
          recentSms = allSms.filter((m) => m.time && new Date(m.time) > last24Hours);
        } else if (isAgent) {
          const { messages: agentMsgs } = await storage.getMessagesWithOwnership({
            agentId: userId,
            includeAgentOwn: true,
            startDate: last24Hours,
            limit: 200,
          });
          recentSms = agentMsgs as any[];
        } else if (isClient) {
          const { messages: clientMsgs } = await storage.getMessagesWithOwnership({
            clientId: userId,
            startDate: last24Hours,
            limit: 200,
          });
          recentSms = clientMsgs as any[];
        }

        if (recentSms.length > 0) {
          breakdown["smsCdr"] = recentSms.length;
          total += recentSms.length;
          const sorted = [...recentSms].sort((a, b) => new Date(b.time ?? 0).getTime() - new Date(a.time ?? 0).getTime());
          for (const m of sorted.slice(0, 5)) {
            recentSmsMessages.push({
              id: m.id || "",
              number: m.number || "",
              cllr: m.cllr || m.cllr || "",
              content: m.content || "",
              time: m.time ? new Date(m.time).toISOString() : "",
              cause: m.cause || "Success",
            });
          }
        }
      } catch {}

      // Unread support chat messages (admin + agent see unread from clients)
      try {
        if (isAdmin || isAgent) {
          const convs = isAdmin
            ? await storage.getSupportConversations()
            : await storage.getSupportConversationsByUser(userId);
          let unreadSupport = 0;
          for (const conv of convs) {
            const msgs = await storage.getSupportMessages(conv.id);
            const unread = msgs.filter((m) => {
              const isForAdmin = isAdmin && m.senderRole !== "admin" && m.senderRole !== "sub_admin";
              const isForAgent = isAgent && m.senderRole === "admin";
              return (isForAdmin || isForAgent) && !m.readAt;
            });
            unreadSupport += unread.length;
          }
          if (unreadSupport > 0) { breakdown["supportChat"] = unreadSupport; total += unreadSupport; }
        }
      } catch {}

      // Inactivity notifications
      try {
        const inactiv = await storage.getInactivityNotificationsByUser(userId);
        const unreadInactiv = inactiv.filter((n: any) => !n.isRead).length;
        if (unreadInactiv > 0) { breakdown["inactivity"] = unreadInactiv; total += unreadInactiv; }
      } catch {}

      return res.json({ total, breakdown, recentSmsMessages, timestamp: Date.now() });
    } catch (error: any) {
      res.status(500).json({ total: 0, breakdown: {}, timestamp: Date.now() });
    }
  });
  // ────────────────────────────────────────────────────────────────────────────

  // Credit Requests Routes
  app.get("/api/credit-requests", requireAuth, async (req, res) => {
    try {
      const requests = await storage.getCreditRequests();
      return res.json(requests);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get credit requests" });
    }
  });

  app.get("/api/credit-requests/user/:userId", requireAuth, async (req, res) => {
    try {
      const requests = await storage.getCreditRequestsByUser(req.params.userId as string);
      return res.json(requests);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get user credit requests" });
    }
  });

  app.post("/api/credit-requests", requireAuth, async (req, res) => {
    try {
      const request = await storage.createCreditRequest(req.body);
      return res.json(request);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create credit request" });
    }
  });

  app.patch("/api/credit-requests/:id/status", requireAdmin, async (req, res) => {
    try {
      const request = await storage.updateCreditRequestStatus(req.params.id as string, req.body.status);

      if (req.body.status === "approved" && request.telegramChatId) {
        const approvalMessage =
          `<b>Withdrawal Approved!</b>\n` +
          `<b>تم الموافقة على طلب السحب!</b>\n\n` +
          `<b>Amount / المبلغ:</b> ${request.amount} ${request.currency}\n\n` +
          `Funds withdrawn successfully.\n` +
          `تم سحب الأموال بنجاح.\n\n` +
          `Thank you for using our service!\n` +
          `شكراً لتعاملك معنا!`;
        await sendTelegramNotification(request.telegramChatId, approvalMessage);
      }

      if (req.body.status === "rejected" && request.telegramChatId) {
        const rejectionMessage =
          `<b>Withdrawal Rejected</b>\n` +
          `<b>تم رفض طلب السحب</b>\n\n` +
          `<b>Amount / المبلغ:</b> ${request.amount} ${request.currency}\n\n` +
          `For more info, contact administration.\n` +
          `للمزيد من المعلومات، تواصل مع الإدارة.`;
        await sendTelegramNotification(request.telegramChatId, rejectionMessage);
      }

      return res.json(request);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update credit request status" });
    }
  });

  // Platform Info - Public (no auth required)
  app.get("/api/platform-info", async (_req, res) => {
    try {
      const info = await storage.getPlatformInfo();
      if (!info) {
        return res.json({});
      }
      const publicInfo: Record<string, any> = {};
      if (info.platformName) publicInfo.platformName = info.platformName;
      if (info.platformSubtitle) publicInfo.platformSubtitle = info.platformSubtitle;
      if (info.contactEmailVisible && info.contactEmail) publicInfo.contactEmail = info.contactEmail;
      if (info.facebookVisible && info.facebookUrl) publicInfo.facebookUrl = info.facebookUrl;
      if (info.whatsappVisible && info.whatsappNumber) publicInfo.whatsappNumber = info.whatsappNumber;
      if (info.telegramVisible && info.telegramUsername) publicInfo.telegramUsername = info.telegramUsername;
      if (info.sidebarTickerEnabled) {
        publicInfo.sidebarTickerEnabled = true;
        publicInfo.sidebarTickerText = info.sidebarTickerText || "";
      }
      if (info.ramadanMode) {
        publicInfo.ramadanMode = true;
      }
      publicInfo.loginBackgroundType = info.loginBackgroundType || "default";
      if (info.loginBackgroundImage) publicInfo.loginBackgroundImage = info.loginBackgroundImage;
      if (info.loginGradientColor1) publicInfo.loginGradientColor1 = info.loginGradientColor1;
      if (info.loginGradientColor2) publicInfo.loginGradientColor2 = info.loginGradientColor2;
      if (info.customExchangeRate) publicInfo.exchangeRate = info.customExchangeRate;
      publicInfo.minWithdrawalUsd = info.minWithdrawalUsd || "0";
      publicInfo.minWithdrawalEgp = info.minWithdrawalEgp || "0";
      return res.json(publicInfo);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to load platform info" });
    }
  });

  // Platform Info - Admin (full data)
  app.get("/api/admin/platform-info", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const info = await storage.getPlatformInfo();
      return res.json(info || {});
    } catch (error: any) {
      res.status(500).json({ message: "Failed to load platform info" });
    }
  });

  app.put("/api/admin/platform-info", requireAuth, requireAdmin, async (req, res) => {
    try {
      const data = {
        platformName: req.body.platformName || "Express sms",
        platformSubtitle: req.body.platformSubtitle || "International SMS Platform",
        contactEmail: req.body.contactEmail || "",
        contactEmailVisible: req.body.contactEmailVisible ?? false,
        facebookUrl: req.body.facebookUrl || "",
        facebookVisible: req.body.facebookVisible ?? false,
        whatsappNumber: req.body.whatsappNumber || "",
        whatsappVisible: req.body.whatsappVisible ?? false,
        telegramUsername: req.body.telegramUsername || "",
        telegramVisible: req.body.telegramVisible ?? false,
        sidebarTickerText: req.body.sidebarTickerText || "",
        sidebarTickerEnabled: req.body.sidebarTickerEnabled ?? false,
        ramadanMode: req.body.ramadanMode ?? false,
        loginBackgroundType: req.body.loginBackgroundType || "default",
        loginBackgroundImage: req.body.loginBackgroundImage || "",
        loginGradientColor1: req.body.loginGradientColor1 || "#0a1520",
        loginGradientColor2: req.body.loginGradientColor2 || "#1a2332",
        customExchangeRate: req.body.customExchangeRate || null,
      };
      const info = await storage.updatePlatformInfo(data);
      return res.json(info);
    } catch (error: any) {
      console.error("[platform-info] Save error:", error?.message || error);
      return res.status(500).json({ message: "Failed to update platform info" });
    }
  });

  const loginBgUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, "client/public/images"),
      filename: (_req, file, cb) => {
        const ext = file.originalname.split(".").pop() || "png";
        cb(null, `login-bg-custom.${ext}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Only JPG, PNG, and WEBP allowed"));
      }
    },
  });

  app.post("/api/admin/login-background", requireAuth, requireAdmin, loginBgUpload.single("background") as any, async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      const imagePath = `/images/${req.file.filename}`;
      await storage.updatePlatformInfo({
        loginBackgroundImage: imagePath,
        loginBackgroundType: "image",
      } as any);
      return res.json({ path: imagePath });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to upload background" });
    }
  });

  app.get("/api/reports/my-activity", requireAuth, async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDateStr = req.query.endDate as string;
      let endDate: Date | undefined;
      if (endDateStr) {
        endDate = new Date(endDateStr);
        endDate.setHours(23, 59, 59, 999);
      }
      const history = await storage.getLoginHistoryByUser(req.session.userId as string, startDate, endDate);
      return res.json(history);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get activity" });
    }
  });

  app.get("/api/reports/user-activity", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId as string);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDateStr = req.query.endDate as string;
      let endDate: Date | undefined;
      if (endDateStr) {
        endDate = new Date(endDateStr);
        endDate.setHours(23, 59, 59, 999);
      }

      if (user.role === "admin" || user.role === "tester") {
        const agents = await storage.getUsers();
        const agentIds = agents.filter(u => u.role !== "admin" && u.role !== "client" && u.role !== "tester" && u.role !== "sub_admin").map(u => u.id);
        const history = await db.select().from(loginHistory)
          .where(and(
            sql`${loginHistory.userId} IN ${agentIds.length > 0 ? agentIds : ['none']}`,
            startDate ? gte(loginHistory.createdAt, startDate) : sql`true`,
            endDate ? lte(loginHistory.createdAt, endDate) : sql`true`
          ))
          .orderBy(desc(loginHistory.createdAt));
        return res.json(history);
      } else if (user.role === "client") {
         return res.status(403).json({ message: "Access denied" });
      } else {
        // Agent sees client activity
        const clientsList = await storage.getClientsByAgent(user.id);
        const clientIds = clientsList.map(c => c.id);
        const history = await db.select().from(loginHistory)
          .where(and(
            sql`${loginHistory.userId} IN ${clientIds.length > 0 ? clientIds : ['none']}`,
            startDate ? gte(loginHistory.createdAt, startDate) : sql`true`,
            endDate ? lte(loginHistory.createdAt, endDate) : sql`true`
          ))
          .orderBy(desc(loginHistory.createdAt));
        return res.json(history);
      }
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get user activity" });
    }
  });



  app.get("/api/admin/reports/overview", requireAdmin, async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      let endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();
      if (req.query.endDate && !(req.query.endDate as string).includes('T')) endDate.setHours(23, 59, 59, 999);

      
      const allUsers = await storage.getUsers();
      const allClients = await storage.getClients();
      const allMessages = await storage.getMessages();
      const allSmsNumbers = await storage.getSmsNumbers();
      const allRanges = await storage.getSmsRanges();
      const allProviders = await storage.getSmsProviders();
      const loginLogs = await storage.getLoginHistory(startDate, endDate);
      
      const activeAgents = allUsers.filter(u => u.role === 'agent' && u.isActive);
      const activeClients = allClients.filter(c => c.status === 'active');
      
      const nonSubAdminUsers = allUsers.filter(u => u.role !== 'sub_admin');
      const overview = {
        totalUsers: nonSubAdminUsers.length,
        totalAgents: nonSubAdminUsers.filter(u => u.role === 'agent').length,
        activeAgents: activeAgents.length,
        totalClients: allClients.length,
        activeClients: activeClients.length,
        totalMessages: allMessages.length,
        totalNumbers: allSmsNumbers.length,
        totalRanges: allRanges.length,
        totalProviders: allProviders.length,
        loginCount: loginLogs.length,
      };
      
      return res.json(overview);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get reports overview" });
    }
  });

  app.get("/api/admin/reports/agents", requireAdmin, async (req, res) => {
    try {
      const allUsers = await storage.getUsers();
      const agents = allUsers.filter(u => u.role === 'agent');
      
      const agentReports = await Promise.all(agents.map(async (agent) => {
        const numbers = await storage.getSmsNumbersByUser(agent.id);
        const agentClients = await storage.getClientsByAgent(agent.id);
        return {
          id: agent.id,
          username: agent.username || agent.email,
          name: `${agent.firstName} ${agent.secondName}`.trim(),
          email: agent.email,
          isActive: agent.isActive,
          usdBalance: agent.usdBalance || '0',
          eurBalance: agent.eurBalance || '0',
          numbersCount: numbers.length,
          clientsCount: agentClients.length,
          lastLogin: agent.lastLogin,
          createdAt: agent.createdAt,
        };
      }));
      
      return res.json(agentReports);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get agent reports" });
    }
  });

  app.get("/api/admin/reports/login-history", requireAdmin, async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      let endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();
      if (req.query.endDate && !(req.query.endDate as string).includes('T')) endDate.setHours(23, 59, 59, 999);

      
      const logs = await storage.getLoginHistory(startDate, endDate);
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get login history" });
    }
  });

  app.get("/api/admin/logs/withdraw", requireAdmin, async (req, res) => {
    try {
      const filters: Record<string, unknown> = {};
      if (req.query.userId) filters.userId = req.query.userId as string;
      if (req.query.rangeId) filters.rangeId = req.query.rangeId as string;
      if (req.query.ip) filters.ip = req.query.ip as string;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);
      if (req.query.search) filters.search = req.query.search as string;
      const logs = await storage.getWithdrawLogs(filters);
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get withdraw logs" });
    }
  });

  app.get("/api/admin/logs/failed-logins", requireAdmin, async (req, res) => {
    try {
      const filters: Record<string, unknown> = {};
      if (req.query.ip) filters.ip = req.query.ip as string;
      if (req.query.username) filters.username = req.query.username as string;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);
      if (req.query.search) filters.search = req.query.search as string;
      const logs = await storage.getFailedLoginLogs(filters);
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get failed login logs" });
    }
  });

  app.get("/api/admin/reports/activity", requireAdmin, async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      let endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();
      if (req.query.endDate && !(req.query.endDate as string).includes('T')) endDate.setHours(23, 59, 59, 999);

      
      const allUsers = await storage.getUsers();
      const allClients = await storage.getClients();
      const loginLogs = await storage.getLoginHistory(startDate, endDate);
      const allMessages = await storage.getMessages();
      const allNumbers = await storage.getSmsNumbers();
      const allRanges = await storage.getSmsRanges();
      
      const recentMessages = allMessages.filter(m => {
        const msgDate = m.time ? new Date(m.time) : null;
        return msgDate && msgDate >= startDate && msgDate <= endDate;
      });
      
      const usersInPeriod = allUsers.filter(u => {
        if (u.role === 'sub_admin') return false;
        const created = u.createdAt ? new Date(u.createdAt) : null;
        return created && created >= startDate && created <= endDate;
      });
      
      const activity = {
        newUsers: usersInPeriod.length,
        newAgents: usersInPeriod.filter(u => u.role === 'agent').length,
        messagesInPeriod: recentMessages.length,
        loginsInPeriod: loginLogs.length,
        uniqueLoginsInPeriod: new Set(loginLogs.map(l => l.userId)).size,
        activeRanges: allRanges.filter(r => r.active).length,
        totalNumbers: allNumbers.length,
      };
      
      return res.json(activity);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get activity report" });
    }
  });

  // ===== HTTP Incoming Gateway Routes =====

  app.get("/api/http-endpoints", requireAuth, requireAdmin, async (req, res) => {
    try {
      const endpoints = await storage.getHttpEndpoints();
      return res.json(endpoints);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get HTTP endpoints" });
    }
  });

  app.post("/api/http-endpoints", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = insertHttpEndpointSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const slug = parsed.data.slug.toLowerCase().replace(/[^a-z0-9_-]/g, "");
      if (!slug) {
        return res.status(400).json({ message: "Invalid slug" });
      }
      const existing = await storage.getHttpEndpointBySlug(slug);
      if (existing) {
        return res.status(400).json({ message: "Endpoint slug already exists" });
      }
      const endpoint = await storage.createHttpEndpoint({ ...parsed.data, slug });
      return res.json(endpoint);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create HTTP endpoint" });
    }
  });

  const updateHttpEndpointSchema = z.object({
    name: z.string().min(1).optional(),
    method: z.enum(["GET", "POST", "PUT", "ANY"]).optional(),
    contentType: z.enum(["application/json", "application/x-www-form-urlencoded", "text/plain", "multipart/form-data"]).optional(),
    authType: z.enum(["open", "token", "ip"]).optional(),
    authToken: z.string().optional(),
    allowedIps: z.string().optional(),
    description: z.string().optional(),
  });

  app.put("/api/http-endpoints/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const id = req.params.id as string;
      const parsed = updateHttpEndpointSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const endpoint = await storage.updateHttpEndpoint(id, parsed.data);
      return res.json(endpoint);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update HTTP endpoint" });
    }
  });

  app.patch("/api/http-endpoints/:id/toggle", requireAuth, requireAdmin, async (req, res) => {
    try {
      const id = req.params.id as string;
      const { isActive } = req.body;
      const endpoint = await storage.toggleHttpEndpointActive(id, isActive);
      return res.json(endpoint);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to toggle endpoint" });
    }
  });

  app.delete("/api/http-endpoints/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.deleteHttpEndpoint(req.params.id as string);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete HTTP endpoint" });
    }
  });

  app.get("/api/http-incoming-logs", requireAuth, requireAdmin, async (req, res) => {
    try {
      const filters: Record<string, unknown> = {};
      if (req.query.endpointId) filters.endpointId = req.query.endpointId;
      if (req.query.endpointName) filters.endpointName = req.query.endpointName;
      if (req.query.status) filters.status = req.query.status;
      if (req.query.ip) filters.ip = req.query.ip;
      if (req.query.search) filters.search = req.query.search;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);
      const logs = await storage.getHttpIncomingLogs(filters);
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get incoming logs" });
    }
  });

  app.delete("/api/http-incoming-logs", requireAuth, requireAdmin, async (req, res) => {
    try {
      const endpointId = req.query.endpointId as string | undefined;
      await storage.clearHttpIncomingLogs(endpointId);
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to clear logs" });
    }
  });

  app.get("/api/http-smpp-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      const filters: Record<string, unknown> = {};
      if (req.query.endpointId) filters.endpointId = req.query.endpointId;
      if (req.query.providerId) filters.providerId = req.query.providerId;
      if (req.query.status) filters.status = req.query.status;
      const messages = await storage.getHttpSmppMessages(filters);
      return res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  const smppSendSchema = z.object({
    providerId: z.string().min(1, "Provider ID is required"),
    destination: z.string().min(1, "Destination number is required"),
    message: z.string().min(1, "Message content is required"),
    senderId: z.string().optional().default(""),
  });

  app.post("/api/http-smpp-send", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = smppSendSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid request data" });
      }
      const { providerId, destination, message, senderId } = parsed.data;
      const provider = await storage.getSmsProvider(providerId);
      if (!provider) {
        return res.status(404).json({ message: "SMPP Provider not found" });
      }
      if (!provider.smppHost || !provider.smppPort || !provider.systemId) {
        return res.status(400).json({ message: "Provider SMPP configuration incomplete" });
      }

      const msgRecord = await storage.createHttpSmppMessage({
        providerId: provider.id,
        providerName: provider.providerName,
        sourceAddr: senderId || provider.senderIds || "SMS",
        destAddr: destination,
        messageContent: message,
        rawBody: JSON.stringify(req.body),
        smppStatus: "sending",
        ipAddress: (req.headers as any)["x-forwarded-for"]?.toString().split(",")[0]?.trim() || (req.socket as any).remoteAddress || "unknown",
      });

      const result = await testSmppSms({
        host: provider.smppHost!,
        port: parseInt(String(provider.smppPort || "2775")),
        systemId: provider.systemId!,
        password: provider.smscPassword || "",
        bindType: provider.bindType || "transceiver",
        systemType: provider.systemType || undefined,
        interfaceVersion: provider.interfaceVersion || "3.4",
        destination,
        message,
        senderId: senderId || provider.senderIds || "SMS",
        providerId: provider.id,
      });

      await storage.updateHttpSmppMessage(msgRecord.id, {
        smppStatus: result.success ? "delivered" : "failed",
        smppMessageId: result.messageId || "",
        smppError: result.success ? "" : result.message,
        encoding: result.details?.encoding || "GSM",
        sentAt: result.success ? new Date() : undefined,
      });

      return res.json({
        success: result.success,
        messageId: result.messageId,
        status: result.status,
        message: result.message,
        recordId: msgRecord.id,
      });
    } catch (error: any) {
      res.status(500).json({ message: error?.message || "Failed to send SMPP message" });
    }
  });

  const smppForwardSchema = z.object({
    logId: z.string().min(1, "Log ID is required"),
    providerId: z.string().min(1, "Provider ID is required"),
    destination: z.string().min(1, "Destination number is required"),
    senderId: z.string().optional().default(""),
  });

  app.post("/api/http-smpp-forward", requireAuth, requireAdmin, async (req, res) => {
    try {
      const parsed = smppForwardSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid request data" });
      }
      const { logId, providerId, destination, senderId } = parsed.data;

      const allLogs = await storage.getHttpIncomingLogs({});
      const foundLog = allLogs.find(l => l.id === logId);
      let msgContent = "";
      if (foundLog) {
        try {
          const body = JSON.parse(foundLog.body || "{}");
          msgContent = body.msg || "";
        } catch {}
      }

      if (!msgContent) {
        return res.status(400).json({ message: "No message content found in this log entry" });
      }

      const provider = await storage.getSmsProvider(providerId);
      if (!provider) {
        return res.status(404).json({ message: "SMPP Provider not found" });
      }

      const msgRecord = await storage.createHttpSmppMessage({
        httpLogId: logId,
        providerId: provider.id,
        providerName: provider.providerName,
        sourceAddr: senderId || provider.senderIds || "SMS",
        destAddr: destination,
        messageContent: msgContent,
        rawBody: "",
        smppStatus: "sending",
      });

      const result = await testSmppSms({
        host: provider.smppHost!,
        port: parseInt(String(provider.smppPort || "2775")),
        systemId: provider.systemId!,
        password: provider.smscPassword || "",
        bindType: provider.bindType || "transceiver",
        systemType: provider.systemType || undefined,
        interfaceVersion: provider.interfaceVersion || "3.4",
        destination,
        message: msgContent,
        senderId: senderId || provider.senderIds || "SMS",
        providerId: provider.id,
      });

      await storage.updateHttpSmppMessage(msgRecord.id, {
        smppStatus: result.success ? "delivered" : "failed",
        smppMessageId: result.messageId || "",
        smppError: result.success ? "" : result.message,
        encoding: result.details?.encoding || "GSM",
        sentAt: result.success ? new Date() : undefined,
      });

      return res.json({
        success: result.success,
        messageId: result.messageId,
        status: result.status,
        message: result.message,
      });
    } catch (error: any) {
      res.status(500).json({ message: error?.message || "Failed to forward message" });
    }
  });

  let logs_cache: unknown[] = [];

  // Public HTTP Incoming Gateway handler - accepts any method
  const handleIncoming = async (req: Request, res: Response) => {
    const slug = req.params.slug as string;
    const clientIp = (req.headers as any)["x-forwarded-for"]?.toString().split(",")[0]?.trim() || (req.socket as any).remoteAddress || "unknown";
    const userAgent = (req.headers as any)["user-agent"] || "";
    
    try {
      const endpoint = await storage.getHttpEndpointBySlug(slug);
      
      if (!endpoint) {
        const log: Record<string, unknown> = {
          endpointId: null,
          endpointName: slug,
          ipAddress: clientIp,
          method: req.method,
          headers: JSON.stringify(req.headers),
          body: JSON.stringify(req.body || {}),
          queryParams: JSON.stringify(req.query || {}),
          status: "FAILED",
          statusCode: 404,
          errorMessage: "Endpoint not found",
          responseBody: JSON.stringify({ status: "FAILED", error: "Endpoint not found" }),
          userAgent,
        };
        await storage.createHttpIncomingLog(log);
        return res.status(404).json({ status: "FAILED", error: "Endpoint not found" });
      }

      if (!endpoint.isActive) {
        const log: Record<string, unknown> = {
          endpointId: endpoint.id,
          endpointName: endpoint.name,
          ipAddress: clientIp,
          method: req.method,
          headers: JSON.stringify(req.headers),
          body: JSON.stringify(req.body || {}),
          queryParams: JSON.stringify(req.query || {}),
          status: "FAILED",
          statusCode: 503,
          errorMessage: "Endpoint is disabled",
          responseBody: JSON.stringify({ status: "FAILED", error: "Endpoint is disabled" }),
          userAgent,
        };
        await storage.createHttpIncomingLog(log);
        await storage.incrementHttpEndpointStats(endpoint.id, false);
        return res.status(503).json({ status: "FAILED", error: "Endpoint is disabled" });
      }

      // Check method
      if (endpoint.method !== "ANY" && req.method !== endpoint.method) {
        const log: Record<string, unknown> = {
          endpointId: endpoint.id,
          endpointName: endpoint.name,
          ipAddress: clientIp,
          method: req.method,
          headers: JSON.stringify(req.headers),
          body: JSON.stringify(req.body || {}),
          queryParams: JSON.stringify(req.query || {}),
          status: "FAILED",
          statusCode: 405,
          errorMessage: `Method not allowed. Expected: ${endpoint.method}`,
          responseBody: JSON.stringify({ status: "FAILED", error: `Method not allowed. Expected: ${endpoint.method}` }),
          userAgent,
        };
        await storage.createHttpIncomingLog(log);
        await storage.incrementHttpEndpointStats(endpoint.id, false);
        return res.status(405).json({ status: "FAILED", error: `Method not allowed. Expected: ${endpoint.method}` });
      }

      // Check auth
      if (endpoint.authType === "token") {
        const authHeader = (req.headers as any)["authorization"] || "";
        const token = authHeader.replace("Bearer ", "").trim();
        if (!token || token !== endpoint.authToken) {
          const log: Record<string, unknown> = {
            endpointId: endpoint.id,
            endpointName: endpoint.name,
            ipAddress: clientIp,
            method: req.method,
            headers: JSON.stringify(req.headers),
            body: JSON.stringify(req.body || {}),
            queryParams: JSON.stringify(req.query || {}),
            status: "FAILED",
            statusCode: 401,
            errorMessage: "Unauthorized - Invalid token",
            responseBody: JSON.stringify({ status: "FAILED", error: "Unauthorized" }),
            userAgent,
          };
          await storage.createHttpIncomingLog(log);
          await storage.incrementHttpEndpointStats(endpoint.id, false);
          return res.status(401).json({ status: "FAILED", error: "Unauthorized" });
        }
      }

      if ((endpoint.allowedIps || "").trim()) {
        const allowedList = endpoint.allowedIps!.split(/[\n,;]/).map(ip => normalizeIp(ip.trim())).filter(Boolean);
        const normalizedClient = normalizeIp(clientIp);
        if (allowedList.length > 0 && !allowedList.includes(normalizedClient)) {
          const log: Record<string, unknown> = {
            endpointId: endpoint.id,
            endpointName: endpoint.name,
            ipAddress: clientIp,
            method: req.method,
            headers: JSON.stringify(req.headers),
            body: JSON.stringify(req.body || {}),
            queryParams: JSON.stringify(req.query || {}),
            status: "FAILED",
            statusCode: 403,
            errorMessage: `IP not allowed: ${clientIp}`,
            responseBody: JSON.stringify({ status: "FAILED", error: "IP not allowed" }),
            userAgent,
          };
          await storage.createHttpIncomingLog(log);
          await storage.incrementHttpEndpointStats(endpoint.id, false);
          return res.status(403).json({ status: "FAILED", error: "IP not allowed" });
        }
      }

      const bodyData = req.body || {};
      const queryData = req.query || {};
      const allData = { ...queryData, ...bodyData };

      // Expanded message field detection — supports many provider formats
      const MSG_FIELDS = ['msg', 'text', 'message', 'content', 'sms', 'body', 'sms_text', 'smstext', 'sms_msg', 'smsmsg', 'sms_body', 'smsbody', 'sms_content', 'smscontent', 'textmessage', 'messagetext', 'sms_message', 'data', 'payload', 'smsMsg', 'msgText', 'msg_text', 'MessageBody', 'messagebody', 'Body', 'Text', 'Message'];
      let msg: string | null = null;
      for (const f of MSG_FIELDS) {
        const val = allData[f] || allData[f.toLowerCase()] || allData[f.toUpperCase()];
        if (val && typeof val === 'string' && val.trim().length > 0) { msg = val.trim(); break; }
      }
      // Last-resort: if body has any non-empty string value that isn't a phone/id field, use it
      if (!msg && req.method !== 'GET') {
        const SKIP_FIELDS = new Set(['num', 'number', 'phone', 'to', 'dest', 'destination', 'mobile', 'msisdn', 'tel', 'cli', 'from', 'sender', 'senderId', 'sender_id', 'dt', 'date', 'time', 'datetime', 'timestamp', 'id', 'uuid', 'msgid', 'token', 'slug']);
        for (const [k, v] of Object.entries(allData)) {
          if (!SKIP_FIELDS.has(k.toLowerCase()) && typeof v === 'string' && v.trim().length > 0 && v.trim().length < 2000) {
            msg = v.trim();
            break;
          }
        }
      }

      if (!msg && req.method !== "GET") {
        const failResponse = { status: "FAILED", error: "Missing required field. Please send your data inside a field named 'msg', 'text', 'message', 'content', 'sms', or 'body'.", fields: { message: "msg, text, message, content, sms, body, sms_text, sms_body", number: "num, number, to, dest, destination, phone", cli: "cli, from, sender, senderId", date: "dt (optional, auto-set if not provided)" } };
        const log: Record<string, unknown> = {
          endpointId: endpoint.id,
          endpointName: endpoint.name,
          ipAddress: clientIp,
          method: req.method,
          headers: JSON.stringify(req.headers),
          body: JSON.stringify(bodyData),
          queryParams: JSON.stringify(queryData),
          status: "FAILED",
          statusCode: 400,
          errorMessage: "Missing required field: msg/text/message/content/sms",
          responseBody: JSON.stringify(failResponse),
          userAgent,
        };
        await storage.createHttpIncomingLog(log);
        await storage.incrementHttpEndpointStats(endpoint.id, false);
        return res.status(400).json(failResponse);
      }

      const mappedNum = allData.num || allData.number || allData.to || allData.dest || allData.destination || allData.phone || allData.msisdn || allData.mobile || allData.recipient || allData.tel || "";
      const mappedCli = allData.cli || allData.cllr || allData.from || allData.sender || allData.senderId || allData.sender_id || allData.source || allData.originator || allData.msisdn || "";
      const mappedDt = allData.dt || allData.date || allData.time || allData.datetime || allData.timestamp || null;
      const successResponse = { status: "OK", message: "Received", msg: msg || null, num: mappedNum || null, cli: mappedCli || null, dt: mappedDt, timestamp: new Date().toISOString() };
      const log: Record<string, unknown> = {
        endpointId: endpoint.id,
        endpointName: endpoint.name,
        ipAddress: clientIp,
        method: req.method,
        headers: JSON.stringify(req.headers),
        body: JSON.stringify(bodyData),
        queryParams: JSON.stringify(queryData),
        status: "SUCCESS",
        statusCode: 200,
        errorMessage: "",
        responseBody: JSON.stringify(successResponse),
        userAgent,
      };
      const savedLog = await storage.createHttpIncomingLog(log);
      await storage.incrementHttpEndpointStats(endpoint.id, true);

      if (msg && savedLog) {
        try {
          logs_cache = [...(logs_cache || []), savedLog].slice(-200);
        } catch {}

        try {
          const allBodyFields = { ...queryData, ...bodyData };
          const destination = allBodyFields.num || allBodyFields.number || allBodyFields.to || allBodyFields.dest || allBodyFields.destination || allBodyFields.phone || "";
          const cliValue = allBodyFields.cli || allBodyFields.cllr || allBodyFields.from || allBodyFields.sender || allBodyFields.senderId || "";
          const programName = cliValue || allBodyFields.program || allBodyFields.app || endpoint.name || "HTTP Gateway";
          const customDate = allBodyFields.dt ? new Date(allBodyFields.dt) : undefined;
          const destNum = String(destination || clientIp);

          const numInfo = await storage.getNumberRegistrationInfo(destNum);
          const receivedAt = (customDate && !isNaN(customDate.getTime())) ? customDate : new Date();
          const httpMsg = await storage.createMessage({
            country: allBodyFields.country || "HTTP",
            number: destNum,
            cllr: String(programName),
            content: String(msg),
            provider: "HTTP Incoming",
            type: "HTTP",
            cause: "Success",
            ip: clientIp,
            payout: numInfo && numInfo.payout && numInfo.payout !== '0' ? numInfo.payout : '0.00',
            clientPayout: numInfo?.clientPayout || '0.00',
            range: numInfo?.rangeName || null,
            userId: numInfo?.userId || null,
            clientName: numInfo?.clientName || null,
            agentName: numInfo?.agentName || null,
            ...(customDate && !isNaN(customDate.getTime()) ? { time: customDate } : {}),
          });

          if (numInfo) {
            try {
              const ownership = await storage.resolveMessageOwnership(destNum, receivedAt);
              await storage.createMessageOwnership({
                messageId: httpMsg.id,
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
              storage.enforceMessageLimits(ownership.rangeId, destNum).catch((err) => { console.error('[limit] http enforce error:', err); });
            } catch (ownershipErr) {
              console.error(`[ownership] Failed to record ownership for HTTP message ${httpMsg.id}:`, ownershipErr);
            }
          } else {
            // No registered number — create a basic ownership so the message appears in admin view
            try {
              await storage.createMessageOwnership({
                messageId: httpMsg.id,
                ownerUserId: null,
                ownerRole: "HTTP",
                agentId: null,
                clientId: null,
                rangeId: null,
                rangeName: null,
                numberId: null,
                payout: '0.00',
                agentPayout: '0.00',
                clientPayout: '0.00',
                currency: 'USD',
              });
            } catch (ownershipErr) {
              console.error(`[ownership] Failed to create HTTP ownership for message ${httpMsg.id}:`, ownershipErr);
            }
          }
        } catch {}

        try {
          const providers = await storage.getSmsProviders();
          const activeProviders = providers.filter(p => p.isActive && p.smppHost && p.systemId);
          if (activeProviders.length > 0) {
            const allBodyFields = { ...queryData, ...bodyData };
            const destination = allBodyFields.num || allBodyFields.number || allBodyFields.to || allBodyFields.dest || allBodyFields.destination || allBodyFields.phone || "";
            const sender = allBodyFields.cllr || allBodyFields.from || allBodyFields.sender || allBodyFields.senderId || activeProviders[0].senderIds || "HTTP";

            if (destination) {
              // SMPP Failover: try each active provider until one succeeds
              (async () => {
                let lastError = "";
                for (const activeProvider of activeProviders) {
                  try {
                    const msgRecord = await storage.createHttpSmppMessage({
                      httpLogId: savedLog.id,
                      endpointId: endpoint.id,
                      providerId: activeProvider.id,
                      providerName: activeProvider.providerName,
                      sourceAddr: sender,
                      destAddr: String(destination),
                      messageContent: String(msg),
                      rawBody: JSON.stringify(bodyData),
                      smppStatus: "sending",
                      ipAddress: clientIp,
                    });

                    const result = await testSmppSms({
                      host: activeProvider.smppHost!,
                      port: parseInt(String(activeProvider.smppPort || "2775")),
                      systemId: activeProvider.systemId!,
                      password: activeProvider.smscPassword || "",
                      bindType: activeProvider.bindType || "transceiver",
                      systemType: activeProvider.systemType || undefined,
                      interfaceVersion: activeProvider.interfaceVersion || "3.4",
                      destination: String(destination),
                      message: String(msg),
                      senderId: sender,
                      providerId: activeProvider.id,
                    });

                    await storage.updateHttpSmppMessage(msgRecord.id, {
                      smppStatus: result.success ? "delivered" : "failed",
                      smppMessageId: result.messageId || "",
                      smppError: result.success ? "" : result.message,
                      encoding: result.details?.encoding || "GSM",
                      sentAt: result.success ? new Date() : undefined,
                    }).catch(() => {});

                    if (result.success) {
                      console.log(`[SMPP-Failover] Sent via ${activeProvider.providerName}`);
                      break;
                    } else {
                      lastError = result.message || "failed";
                      console.warn(`[SMPP-Failover] ${activeProvider.providerName} failed: ${lastError}, trying next...`);
                    }
                  } catch (providerErr: any) {
                    lastError = providerErr?.message || "error";
                    console.warn(`[SMPP-Failover] ${activeProvider.providerName} error: ${lastError}, trying next...`);
                  }
                }
                if (lastError) console.warn(`[SMPP-Failover] All providers failed: ${lastError}`);
              })().catch(() => {});
            }
          }
        } catch {}
      }

      return res.status(200).json(successResponse);

    } catch (error: any) {
      const log: Record<string, unknown> = {
        endpointId: null,
        endpointName: slug,
        ipAddress: clientIp,
        method: req.method,
        headers: JSON.stringify(req.headers || {}),
        body: JSON.stringify(req.body || {}),
        queryParams: JSON.stringify(req.query || {}),
        status: "FAILED",
        statusCode: 500,
        errorMessage: error?.message || "Internal server error",
        responseBody: JSON.stringify({ status: "FAILED", error: "Internal server error" }),
        userAgent,
      };
      await storage.createHttpIncomingLog(log);
      return res.status(500).json({ status: "FAILED", error: "Internal server error" });
    }
  };

  app.all("/http/incoming/:slug", handleIncoming);


  app.get("/api/inactivity-notifications", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).session?.userId;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const notifications = await storage.getInactivityNotificationsByUser(userId);
      return res.json(notifications);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });



  app.get("/api/admin/time-settings", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const settings = await storage.getTimeSettings();
      return res.json(settings);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get time settings" });
    }
  });

  app.put("/api/admin/time-settings/:counterType", requireAuth, requireAdmin, async (req, res) => {
    try {
      const counterType = req.params.counterType as string;
      const validTypes = ['yesterday', 'week', 'month', 'year'];
      if (!validTypes.includes(counterType)) {
        return res.status(400).json({ message: "Invalid counter type" });
      }
      const { resetHour, resetMinute, isEnabled } = req.body;
      if (resetHour < 0 || resetHour > 23 || resetMinute < 0 || resetMinute > 59) {
        return res.status(400).json({ message: "Invalid time values" });
      }
      const setting = await storage.upsertTimeSetting(counterType as string, {
        resetHour: parseInt(resetHour),
        resetMinute: parseInt(resetMinute),
        isEnabled: Boolean(isEnabled),
      });

      const { initResetScheduler } = await import("./reset-scheduler");
      initResetScheduler();
      return res.json(setting);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update time setting" });
    }
  });

  app.post("/api/admin/time-settings/:counterType/reset-now", requireAuth, requireAdmin, async (req, res) => {
    try {
      const counterType = req.params.counterType as string;
      const validTypes = ['yesterday', 'week', 'month', 'year'];
      if (!validTypes.includes(counterType)) {
        return res.status(400).json({ message: "Invalid counter type" });
      }
      await storage.updateTimeSettingLastReset(counterType as string);
      return res.json({ message: `Counter "${counterType}" has been reset` });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to reset counter" });
    }
  });

  // ─── HTTP Incoming Providers (admin CRUD) ───────────────────────────────────
  app.get("/api/admin/http-incoming-providers", requireAuth, requireAdmin, async (req, res) => {
    try {
      const providers = await storage.getHttpIncomingProviders();
      return res.json(providers);
    } catch (e) {
      res.status(500).json({ message: "Failed to fetch providers" });
    }
  });

  app.post("/api/admin/http-incoming-providers", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { name, ipAddresses, cliField, messageField, uniqueIdField } = req.body;
      if (!name?.trim()) return res.status(400).json({ message: "Provider name is required" });
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
      const provider = await storage.createHttpIncomingProvider({ name, slug, ipAddresses: ipAddresses || "", cliField: cliField || "cli", messageField: messageField || "message", uniqueIdField: uniqueIdField || "uuid" });
      return res.json(provider);
    } catch (e) {
      res.status(500).json({ message: "Failed to create provider" });
    }
  });

  app.put("/api/admin/http-incoming-providers/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { name, ipAddresses, cliField, messageField, uniqueIdField, isActive } = req.body;
      const data: Record<string, unknown> = {};
      if (name !== undefined) data.name = name;
      if (ipAddresses !== undefined) data.ipAddresses = ipAddresses;
      if (cliField !== undefined) data.cliField = cliField;
      if (messageField !== undefined) data.messageField = messageField;
      if (uniqueIdField !== undefined) data.uniqueIdField = uniqueIdField;
      if (isActive !== undefined) data.isActive = isActive;
      const provider = await storage.updateHttpIncomingProvider(req.params.id as string, data);
      return res.json(provider);
    } catch (e) {
      res.status(500).json({ message: "Failed to update provider" });
    }
  });

  app.delete("/api/admin/http-incoming-providers/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.deleteHttpIncomingProvider(req.params.id as string);
      return res.json({ success: true });
    } catch (e) {
      res.status(500).json({ message: "Failed to delete provider" });
    }
  });

  app.get("/api/admin/http-incoming-providers/:id/check-ip", requireAuth, requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getHttpIncomingProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });
      const messages = await storage.getHttpIncomingMessages({ providerId: provider.id, limit: 5 });

      // Also check old-system logs by matching slug/name as endpoint name
      const oldLogs = await storage.getHttpIncomingLogs()
        .then((logs: any[]) => logs.filter((l) => l.endpointName === provider.slug || l.endpointName === provider.name).slice(0, 5))
        .catch(() => []);

      const hasTraffic = messages.length > 0 || (provider.totalReceived ?? 0) > 0;
      const lastMessage = messages[0] || null;
      const lastLog = oldLogs[0] || null;

      return res.json({
        hasTraffic,
        lastIp: provider.lastIp || lastLog?.ipAddress || null,
        lastReceivedAt: provider.lastReceivedAt || lastLog?.createdAt || null,
        totalReceived: provider.totalReceived || 0,
        lastMessageContent: lastMessage?.messageContent || null,
        lastMessageCli: lastMessage?.cli || null,
        recentLogs: oldLogs.map((l) => ({ status: l.status, ip: l.ipAddress, time: l.createdAt, error: l.errorMessage })),
      });
    } catch (e) {
      res.status(500).json({ message: "Failed to check IP" });
    }
  });

  app.get("/api/admin/http-incoming-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      const filters: Record<string, unknown> = {};
      if (req.query.providerId) filters.providerId = req.query.providerId as string;
      filters.limit = req.query.limit ? parseInt(req.query.limit as string) : 200;
      const messages = await storage.getHttpIncomingMessages(filters);
      return res.json(messages);
    } catch (e) {
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // ─── Public incoming endpoint (called by providers) ─────────────────────────
  // ─── IP normalization helper ───────────────────────────────────────────────
  function normalizeIp(ip: string): string {
    if (!ip) return "unknown";
    if (ip.startsWith("::ffff:")) return ip.slice(7);
    if (ip === "::1") return "127.0.0.1";
    return ip;
  }

  function ipInCidr(ip: string, cidr: string): boolean {
    try {
      const [range, bits] = cidr.split("/");
      if (!bits) return false;
      const mask = ~((1 << (32 - parseInt(bits, 10))) - 1) >>> 0;
      const ipNum = ip.split(".").reduce((acc, oct) => (acc * 256) + parseInt(oct, 10), 0) >>> 0;
      const rangeNum = range.split(".").reduce((acc, oct) => (acc * 256) + parseInt(oct, 10), 0) >>> 0;
      return (ipNum & mask) === (rangeNum & mask);
    } catch {
      return false;
    }
  }

  function ipMatchesWhitelist(senderIp: string, allowedIps: string[]): boolean {
    const normalizedSender = normalizeIp(senderIp);
    return allowedIps.some((entry) => {
      const normalizedEntry = normalizeIp(entry.trim());
      if (normalizedEntry === "*") return true;
      if (normalizedEntry.includes("/")) return ipInCidr(normalizedSender, normalizedEntry);
      return normalizedSender === normalizedEntry;
    });
  }

  function extractClientIp(req: any): string {
    const cfIp = (req.headers as any)["cf-connecting-ip"] as string;
    if (cfIp?.trim()) return normalizeIp(cfIp.trim());

    const realIp = (req.headers as any)["x-real-ip"] as string;
    if (realIp?.trim()) return normalizeIp(realIp.trim());

    const forwarded = (req.headers as any)["x-forwarded-for"] as string;
    if (forwarded?.trim()) return normalizeIp(forwarded.split(",")[0].trim());

    return normalizeIp((req.socket as any)?.remoteAddress || "unknown");
  }

  function extractClientIpDebug(req: any): { ip: string; debug: Record<string, string> } {
    const socketAddr = normalizeIp((req.socket as any)?.remoteAddress || "unknown");
    const cfIp = ((req.headers as any)["cf-connecting-ip"] as string || "").trim();
    const realIp = ((req.headers as any)["x-real-ip"] as string || "").trim();
    const xffRaw = ((req.headers as any)["x-forwarded-for"] as string || "").trim();
    const xffFirst = xffRaw ? normalizeIp(xffRaw.split(",")[0].trim()) : "";

    let finalIp = socketAddr;
    if (cfIp) finalIp = normalizeIp(cfIp);
    else if (realIp) finalIp = normalizeIp(realIp);
    else if (xffFirst) finalIp = xffFirst;

    return {
      ip: finalIp,
      debug: {
        "socket.remoteAddress": socketAddr,
        "CF-Connecting-IP": cfIp || "-",
        "X-Real-IP": realIp || "-",
        "X-Forwarded-For": xffRaw || "-",
        "XFF-First": xffFirst || "-",
        "FINAL-IP": finalIp,
      },
    };
  }

  // ─── DLR (Delivery Report) endpoint ──────────────────────────────────────
  app.all("/dlr", async (req, res) => {
    try {
      const params: Record<string, string> = {
        ...(req.query as Record<string, string>),
        ...(req.body as Record<string, string>),
      };
      const msgid = String(params.msgid || params.msgId || params.id || "");
      const number = String(params.to || params.number || params.msisdn || params.phone || "");
      const message = String(params.message || params.text || params.msg || "");
      const rawStatus = String(params.status || params.dlrstatus || "");
      const time = String(params.time || params.donedate || params.submitdate || "");

      const mappedStatus =
        rawStatus.toUpperCase() === "DELIVRD" ? "delivered" :
        rawStatus.toUpperCase() === "UNDELIV" ? "failed" :
        rawStatus.toUpperCase() === "FAILED" ? "failed" :
        rawStatus.toUpperCase() === "REJECTD" ? "failed" :
        "pending";

      const senderIp = (
        ((req.headers as any)["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        ((req.headers as any)["x-real-ip"] as string) ||
        (req.socket as any)?.remoteAddress ||
        "unknown"
      );

      const dlrData = { msgid, number, message, status: mappedStatus, rawStatus, time, senderIp };

      await Promise.all([
        storage.createDlrMessage(dlrData),
        storage.createIncomingMessage(dlrData),
      ]);

      return res.json({ success: true, status: mappedStatus });
    } catch (error: any) {
      console.error("[/dlr] error:", error);
      return res.status(500).json({ success: false, error: "Internal error" });
    }
  });

  // Admin: get DLR messages
  app.get("/api/admin/dlr-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { status, limit } = req.query;
      const messages = await storage.getDlrMessages({
        status: status as string | undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get DLR messages" });
    }
  });

  // Admin: clear DLR messages
  app.delete("/api/admin/dlr-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.clearDlrMessages();
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to clear DLR messages" });
    }
  });

  // Admin: pull DLR messages from external URL
  app.post("/api/admin/dlr-messages/pull-url", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { url, method = "GET" } = req.body;
      if (!url) return res.status(400).json({ message: "URL is required" });

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
      } catch {
        return res.status(400).json({ message: "Invalid URL" });
      }

      const response = await fetch(parsedUrl.toString(), {
        method: method.toUpperCase(),
        headers: { "User-Agent": "ExpressSMS-DLR/1.0", "Accept": "application/json, text/plain, */*" },
        signal: AbortSignal.timeout(15000),
      });

      const raw = await response.text();
      let records: Record<string, unknown>[] = [];

      // Try JSON first
      try {
        const data = JSON.parse(raw);
        if (Array.isArray(data)) records = data;
        else if (data && Array.isArray(data.messages)) records = data.messages;
        else if (data && Array.isArray(data.data)) records = data.data;
        else if (data && Array.isArray(data.results)) records = data.results;
        else if (data && typeof data === "object") records = [data as Record<string, unknown>];
      } catch {
        // Try newline-separated key=value pairs or CSV: msgid,status,number,message,time
        const lines = raw.split(/\r?\n/).filter(l => l.trim());
        for (const line of lines) {
          if (line.includes("=")) {
            // key=value&key2=value2 format
            const params = new URLSearchParams(line);
            const obj: Record<string, unknown> = {};
            params.forEach((v, k) => { obj[k] = v; });
            if (Object.keys(obj).length > 0) records.push(obj);
          } else if (line.includes(",")) {
            // CSV: msgid,status,number,message,time
            const parts = line.split(",").map(p => p.trim());
            records.push({ msgid: parts[0], status: parts[1], number: parts[2], message: parts[3], time: parts[4] });
          }
        }
      }

      let imported = 0;
      const errors: string[] = [];

      for (const rec of records) {
        try {
          const rawStatus = String(rec.status || rec.dlrstatus || rec.StatusCode || rec.stat || "");
          const upper = rawStatus.toUpperCase();
          const mappedStatus =
            upper === "DELIVRD" ? "delivered" :
            upper === "UNDELIV" ? "failed" :
            upper === "FAILED"  ? "failed" :
            upper === "REJECTD" ? "failed" : "pending";

          await storage.createDlrMessage({
            msgid:     String(rec.msgid   || rec.id        || rec.messageId    || rec.MessageID    || ""),
            number:    String(rec.to      || rec.number    || rec.msisdn       || rec.phone        || rec.recipient || ""),
            message:   String(rec.message || rec.text      || rec.msg          || ""),
            status:    mappedStatus,
            rawStatus,
            time:      String(rec.time    || rec.donedate  || rec.done_date    || rec.date         || ""),
            senderIp:  parsedUrl.hostname,
          });
          imported++;
        } catch (err: unknown) {
          errors.push((err as any)?.message || "Unknown error");
        }
      }

      return res.json({
        imported,
        total: records.length,
        errors: errors.slice(0, 5),
        httpStatus: response.status,
        rawPreview: raw.substring(0, 300),
      });
    } catch (error: any) {
      res.status(500).json({ message: error?.message || "Failed to fetch from URL" });
    }
  });

  // Admin: get incoming messages
  app.get("/api/admin/incoming-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { status, limit } = req.query;
      const messages = await storage.getIncomingMessages({
        status: status as string | undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get incoming messages" });
    }
  });

  // Admin: clear incoming messages
  app.delete("/api/admin/incoming-messages", requireAuth, requireAdmin, async (req, res) => {
    try {
      await storage.clearIncomingMessages();
      return res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to clear incoming messages" });
    }
  });

  // Admin: provider connection test
  app.get("/api/admin/http-incoming-providers/:id/test-connection", requireAuth, requireAdmin, async (req, res) => {
    try {
      const provider = await storage.getHttpIncomingProvider(req.params.id as string);
      if (!provider) return res.status(404).json({ message: "Provider not found" });

      const messages = await storage.getHttpIncomingMessages({ providerId: provider.id, limit: 10 });
      const now = Date.now();
      const last24hMs = 24 * 60 * 60 * 1000;

      let connectionStatus: "connected" | "disconnected" | "error";

      if (!provider.isActive) {
        connectionStatus = "error";
      } else if ((provider.totalReceived ?? 0) > 0) {
        const lastTime = provider.lastReceivedAt ? new Date(provider.lastReceivedAt).getTime() : 0;
        connectionStatus = (now - lastTime) < last24hMs ? "connected" : "disconnected";
      } else if (messages.length > 0) {
        connectionStatus = "connected";
      } else {
        connectionStatus = "disconnected";
      }

      return res.json({
        status: connectionStatus,
        totalReceived: provider.totalReceived || 0,
        lastReceivedAt: provider.lastReceivedAt || null,
        lastIp: provider.lastIp || null,
        isActive: provider.isActive,
      });
    } catch (e) {
      res.status(500).json({ message: "Test failed", status: "error" });
    }
  });

  // ─── Unified /incoming endpoint ──────────────────────────────────────────
  app.all("/incoming", async (req, res) => {
    const { ip: senderIp, debug: ipDebug } = extractClientIpDebug(req);
    const userAgent = (req.headers as any)["user-agent"] || "";
    const rawBody: Record<string, unknown> = { ...(req.query || {}), ...(req.body || {}) };

    const logPrefix = `[/incoming] ip=${senderIp}`;

    const buildLog = (
      providerName: string,
      statusLabel: "SUCCESS" | "FAILED" | "DUPLICATE",
      statusCode: number,
      errorMessage: string,
      responseBody: object,
    ) => ({
      endpointName: providerName,
      ipAddress: senderIp,
      method: req.method,
      headers: JSON.stringify({ ...req.headers, _ip_debug: ipDebug }),
      body: JSON.stringify(rawBody),
      queryParams: JSON.stringify(req.query || {}),
      status: statusLabel,
      statusCode,
      errorMessage,
      responseBody: JSON.stringify(responseBody),
      userAgent,
    });

    try {
      const providerId  = String(rawBody.providerId  || rawBody.provider_id  || "").trim();
      const providerSlug = String(rawBody.slug || rawBody.providerSlug || "").trim();
      const token       = String(rawBody.token || rawBody.auth_token || "").trim();

      if (!providerId && !providerSlug) {
        console.warn(`${logPrefix} → 403 missing providerId/slug`);
        await storage.createHttpIncomingLog(buildLog("unknown", "FAILED", 403, "Missing providerId or slug", { error: "Unauthorized" })).catch(() => {});
        return res.status(403).json({ error: "Unauthorized" });
      }

      let provider = providerId
        ? await storage.getHttpIncomingProvider(providerId)
        : await storage.getHttpIncomingProviderBySlug(providerSlug);

      if (!provider || !provider.isActive) {
        const key = providerId || providerSlug;
        const msg = !provider ? "Provider not found" : "Provider is disabled";
        console.warn(`${logPrefix} → 403 ${msg} key=${key}`);
        await storage.createHttpIncomingLog(buildLog(key, "FAILED", 403, msg, { error: "Unauthorized" })).catch(() => {});
        return res.status(403).json({ error: "Unauthorized" });
      }

      const expectedToken = (provider.token || "").trim();
      if (expectedToken && token !== expectedToken) {
        console.warn(`${logPrefix} provider=${provider.name} → 403 invalid token`);
        await storage.createHttpIncomingLog(buildLog(provider.name, "FAILED", 403, "Invalid token", { error: "Unauthorized" })).catch(() => {});
        return res.status(403).json({ error: "Unauthorized" });
      }

      const ipAddressesRaw = (provider.ipAddresses || "").trim();
      if (ipAddressesRaw && ipAddressesRaw !== "*") {
        const allowedIps = ipAddressesRaw
          .split(/[\n\r,;\s]+/).map((s: string) => s.trim()).filter(Boolean);
        if (allowedIps.length > 0 && !ipMatchesWhitelist(senderIp, allowedIps)) {
          console.warn(
            `${logPrefix} provider=${provider.name} → 403 IP blocked | FINAL=${senderIp} | allowed=[${allowedIps.join(", ")}]`,
            ipDebug,
          );
          await storage.createHttpIncomingLog(
            buildLog(provider.name, "FAILED", 403, `IP not allowed: ${senderIp}`, { error: "Unauthorized" }),
          ).catch(() => {});
          return res.status(403).json({ error: "Unauthorized" });
        }
      }

      const cliKey = provider.cliField || "cli";
      const from = String(
        rawBody[cliKey] || rawBody.cllr || rawBody.from || rawBody.sender ||
        rawBody.source || ""
      ).trim();

      const toKey = provider.messageField || "to";
      const to = String(
        rawBody.to || rawBody.num || rawBody.number ||
        rawBody.dest || rawBody.destination || ""
      ).trim();

      const msgKey = provider.messageField || "message";
      const text = String(
        rawBody.text || rawBody.message || rawBody.msg ||
        rawBody.content || rawBody.body || rawBody[msgKey] || ""
      ).trim();

      const uidKey = provider.uniqueIdField || "uuid";
      const messageId = String(
        rawBody.uniqueId || rawBody.unique_id || rawBody.message_id ||
        rawBody.msgid || rawBody.uuid || rawBody.id ||
        rawBody[uidKey] || ""
      ).trim();

      if (!from || !text) {
        const missingFields = [!from && "cli/from", !text && "message/text"].filter(Boolean);
        const errMsg = `Missing required fields: ${missingFields.join(", ")}`;
        console.warn(`${logPrefix} provider=${provider.name} → 400 | missing=[${missingFields.join(", ")}] received=[${Object.keys(rawBody).join(", ")}]`);
        await storage.createHttpIncomingLog(
          buildLog(provider.name, "FAILED", 400, errMsg, { error: errMsg, missing: missingFields, received: Object.keys(rawBody) }),
        ).catch(() => {});
        return res.status(400).json({ error: errMsg, missing: missingFields, received: Object.keys(rawBody) });
      }

      const isDuplicate = messageId ? await storage.checkDuplicateIncomingMessage(provider.id, messageId) : false;

      const httpMsg = await storage.createHttpIncomingMessage({
        providerId: provider.id,
        providerName: provider.name,
        senderIp,
        cli: from,
        messageContent: text,
        uniqueId: messageId,
        isDuplicate,
        rawBody: JSON.stringify(rawBody),
      });

      await storage.incrementProviderReceived(provider.id, senderIp);

      const receivedAt = new Date();
      const destNum = to ? to.replace(/\D/g, "").replace(/^00/, "+") : from;
      let numInfo: Awaited<ReturnType<typeof storage.getNumberRegistrationInfo>> = null;
      try { numInfo = await storage.getNumberRegistrationInfo(destNum); } catch {}

      const mainMsg = await storage.createMessage({
        country: String((rawBody as any).country || "HTTP"),
        number: destNum,
        cllr: from,
        content: text,
        provider: provider.name,
        type: "HTTP",
        cause: isDuplicate ? "Duplicate" : "Success",
        ip: senderIp,
        payout: numInfo?.payout || "0.00",
        clientPayout: numInfo?.clientPayout || "0.00",
        range: numInfo?.rangeName || null,
        userId: numInfo?.userId || null,
        clientName: numInfo?.clientName || null,
        agentName: numInfo?.agentName || null,
      });

      setImmediate(async () => {
        try {
          const fwdOwnership = await storage.resolveMessageOwnership(destNum, receivedAt);
          if (fwdOwnership.agentId) {
            await triggerHttpForwarding(fwdOwnership.agentId, {
              message_id: mainMsg.id,
              number: mainMsg.number,
              cli: mainMsg.cllr,
              content: mainMsg.content,
              received_at: mainMsg.time,
              range: mainMsg.range,
              provider: mainMsg.provider,
            });
          }
        } catch {}
      });

      if (to) {
        try {
          try {
            const ownership = await storage.resolveMessageOwnership(destNum, receivedAt);
            await storage.createMessageOwnership({
              messageId: mainMsg.id,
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
            storage.enforceMessageLimits(ownership.rangeId, destNum).catch(() => {});
          } catch {}

          const providers = await storage.getSmsProviders();
          const activeSmppProvider = providers.find((p) => p.isActive && p.smppHost && p.systemId);
          if (activeSmppProvider) {
            const msgRecord = await storage.createHttpSmppMessage({
              httpLogId: null,
              endpointId: null,
              providerId: activeSmppProvider.id,
              providerName: activeSmppProvider.providerName,
              sourceAddr: from,
              destAddr: to,
              messageContent: text,
              rawBody: JSON.stringify(rawBody),
              smppStatus: "sending",
              ipAddress: senderIp,
            });

            testSmppSms({
              host: activeSmppProvider.smppHost!,
              port: parseInt(String(activeSmppProvider.smppPort || "2775")),
              systemId: activeSmppProvider.systemId!,
              password: activeSmppProvider.smscPassword || "",
              bindType: activeSmppProvider.bindType || "transceiver",
              systemType: activeSmppProvider.systemType || undefined,
              interfaceVersion: activeSmppProvider.interfaceVersion || "3.4",
              destination: to,
              message: text,
              senderId: from,
              providerId: activeSmppProvider.id,
            }).then(async (result) => {
              try {
                await storage.updateHttpSmppMessage(msgRecord.id, {
                  smppStatus: result.success ? "delivered" : "failed",
                  smppMessageId: result.messageId || "",
                  smppError: result.success ? "" : result.message,
                  encoding: result.details?.encoding || "GSM",
                  sentAt: result.success ? new Date() : undefined,
                });
              } catch {}
            }).catch(() => {});
          }
        } catch (smppErr) {
          console.error(`${logPrefix} SMPP forward error:`, smppErr);
        }
      }

      const successStatus = isDuplicate ? "DUPLICATE" : "SUCCESS";
      await storage.createHttpIncomingLog(
        buildLog(provider.name, successStatus, 200, isDuplicate ? `Duplicate (id=${messageId})` : "", { status: "received" })
      ).catch(() => {});

      console.info(`${logPrefix} provider=${provider.name} → 200 OK | from=${from} to=${to} dup=${isDuplicate} | FINAL_IP=${senderIp}`);
      return res.status(200).json({ status: "received" });

    } catch (e) {
      console.error(`${logPrefix} → 500 internal error:`, e);
      await storage.createHttpIncomingLog(buildLog("unknown", "FAILED", 500, "Internal server error", { error: "Internal server error" })).catch(() => {});
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/incoming/:slug", async (req, res) => {
    const slug = req.params.slug as string;
    const senderIp = extractClientIp(req);
    const userAgent = (req.headers as any)["user-agent"] || "";
    const logPrefix = `[http-incoming] slug=${slug} ip=${senderIp}`;

    const buildLog = (
      providerName: string,
      statusLabel: "SUCCESS" | "FAILED" | "DUPLICATE",
      statusCode: number,
      errorMessage: string,
      responseBody: object,
      body: Record<string, unknown>,
    ) => ({
      endpointName: providerName,
      ipAddress: senderIp,
      method: req.method,
      headers: JSON.stringify(req.headers),
      body: JSON.stringify(body),
      queryParams: JSON.stringify(req.query || {}),
      status: statusLabel,
      statusCode,
      errorMessage,
      responseBody: JSON.stringify(responseBody),
      userAgent,
    });

    try {
      const provider = await storage.getHttpIncomingProviderBySlug(slug);
      if (!provider || !provider.isActive) {
        const errMsg = !provider ? "Endpoint not found" : "Endpoint is disabled";
        const code = !provider ? 404 : 503;
        console.warn(`${logPrefix} → ${code} ${errMsg}`);
        await storage.createHttpIncomingLog(buildLog(slug, "FAILED", code, errMsg, { error: errMsg }, {})).catch(() => {});
        return res.status(code).json({ error: errMsg });
      }

      const rawBody = { ...(req.query || {}), ...(req.body || {}) };

      const ipAddressesRaw = (provider.ipAddresses || "").trim();
      if (ipAddressesRaw) {
        const allowedIps = ipAddressesRaw
          .split(/[\n,;|\s]+/)
          .map((ip: string) => ip.trim())
          .filter(Boolean);
        if (allowedIps.length > 0 && !ipMatchesWhitelist(senderIp, allowedIps)) {
          const errMsg = `IP not allowed: ${senderIp}`;
          console.warn(`${logPrefix} provider=${provider.name} → 403 | allowed=[${allowedIps.join(", ")}]`);
          await storage.createHttpIncomingLog(
            buildLog(provider.name, "FAILED", 403, errMsg, { error: "IP not allowed", sender_ip: senderIp }, rawBody)
          ).catch(() => {});
          return res.status(403).json({
            error: "IP not allowed",
            sender_ip: senderIp,
            allowed_ips: allowedIps,
          });
        }
      }

      const cliKey = provider.cliField || "cli";
      const msgKey = provider.messageField || "message";
      const uidKey = provider.uniqueIdField || "uuid";

      const rawCli = rawBody[cliKey] !== undefined ? String(rawBody[cliKey]).trim() : "";
      const rawMsg = rawBody[msgKey] !== undefined ? String(rawBody[msgKey]).trim() : "";
      const rawUid = rawBody[uidKey] !== undefined ? String(rawBody[uidKey]).trim() : "";

      const missingFields: string[] = [];
      if (!rawCli) missingFields.push(cliKey);
      if (!rawMsg) missingFields.push(msgKey);
      if (!rawUid) missingFields.push(uidKey);

      if (missingFields.length > 0) {
        const errMsg = `Missing required fields: ${missingFields.join(", ")}`;
        console.warn(`${logPrefix} provider=${provider.name} → 400 | missing=[${missingFields.join(", ")}] received=[${Object.keys(rawBody).join(", ")}]`);
        const responseBody = {
          error: "Missing required fields",
          required_fields: { cli: cliKey, message: msgKey, unique_id: uidKey },
          missing_fields: missingFields,
          received_fields: Object.keys(rawBody),
        };
        await storage.createHttpIncomingLog(
          buildLog(provider.name, "FAILED", 400, errMsg, responseBody, rawBody)
        ).catch(() => {});
        return res.status(400).json(responseBody);
      }

      const isDuplicate = await storage.checkDuplicateIncomingMessage(provider.id, rawUid);

      await storage.createHttpIncomingMessage({
        providerId: provider.id,
        providerName: provider.name,
        senderIp,
        cli: rawCli,
        messageContent: rawMsg,
        uniqueId: rawUid,
        isDuplicate,
        rawBody: JSON.stringify(rawBody),
      });

      await storage.incrementProviderReceived(provider.id, senderIp);

      const successStatus = isDuplicate ? "DUPLICATE" : "SUCCESS";
      await storage.createHttpIncomingLog(
        buildLog(
          provider.name,
          successStatus,
          200,
          isDuplicate ? `Duplicate message (uid=${rawUid})` : "",
          { status: "OK", duplicate: isDuplicate },
          rawBody,
        )
      ).catch(() => {});

      console.info(`${logPrefix} provider=${provider.name} → 200 OK | cli=${rawCli} uid=${rawUid} duplicate=${isDuplicate}`);
      return res.status(200).json({ status: "OK", duplicate: isDuplicate });

    } catch (e) {
      console.error(`${logPrefix} → 500 internal error:`, e);
      await storage.createHttpIncomingLog(
        buildLog(slug, "FAILED", 500, "Internal server error", { error: "Internal server error" }, {})
      ).catch(() => {});
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/incoming/:slug", async (req, res) => {
    try {
      const provider = await storage.getHttpIncomingProviderBySlug(req.params.slug as string);
      if (!provider) return res.status(404).json({ error: "Endpoint not found" });
      const yourIp = extractClientIp(req);
      const allowedIps = provider.ipAddresses?.trim()
        ? provider.ipAddresses.split(/[\n,]/).map((ip: string) => ip.trim()).filter(Boolean)
        : [];
      const ipAllowed = allowedIps.length === 0 || ipMatchesWhitelist(yourIp, allowedIps);
      return res.json({
        status: "active",
        provider: provider.name,
        your_ip: yourIp,
        ip_whitelisted: allowedIps.length > 0,
        ip_allowed: ipAllowed,
        required_fields: {
          cli: provider.cliField || "cli",
          message: provider.messageField || "message",
          unique_id: provider.uniqueIdField || "uuid",
        },
      });
    } catch (e) {
      res.status(500).json({ error: "Error" });
    }
  });

  // TODO: BULK SMS API will be implemented when optOutList and bulkJobs tables are added to schema

  const { initResetScheduler } = await import("./reset-scheduler");
  initResetScheduler();

  return httpServer;
}
