// @ts-nocheck
import { Router } from "express";
import { storage } from "../storage";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";
import { db } from "../db";
import { users, webhookLogs } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { nanoid } from "nanoid";

export function registerWebhookRoutes(router: Router) {
  router.get("/webhook/settings", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      return res.json({
        webhookUrl: user.webhookUrl || null,
        apiToken: user.uniqueCode || null,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to get webhook settings" });
    }
  });

  router.put("/webhook/url", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const { webhookUrl } = z.object({
        webhookUrl: z.string().url("Please enter a valid URL").or(z.literal("")),
      }).parse(req.body);

      const [updated] = await db
        .update(users)
        .set({ webhookUrl: webhookUrl || null })
        .where(eq(users.id, userId))
        .returning();

      return res.json({ webhookUrl: updated.webhookUrl });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update webhook URL" });
    }
  });

  router.post("/webhook/regenerate-token", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const newToken = `TKN-${nanoid(32)}`;

      const [updated] = await db
        .update(users)
        .set({ uniqueCode: newToken, uniqueCodeGeneratedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();

      return res.json({ apiToken: updated.uniqueCode });
    } catch (error) {
      res.status(500).json({ message: "Failed to regenerate API token" });
    }
  });

  router.post("/webhook/test", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });

      const { webhookUrl } = req.body;
      const targetUrl = webhookUrl || user.webhookUrl;

      if (!targetUrl) {
        return res.status(400).json({ message: "No webhook URL configured" });
      }

      const testPayload = {
        event: "test",
        timestamp: new Date().toISOString(),
        api_token: user.uniqueCode,
        data: {
          message_id: "test-" + nanoid(8),
          number: "+1234567890",
          cli: "TEST_SENDER",
          content: "This is a test message from your SMS platform",
          received_at: new Date().toISOString(),
          range: "Test Range",
        },
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const response = await fetch(targetUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Token": user.uniqueCode || "",
            "X-Webhook-Source": "sms-platform",
          },
          body: JSON.stringify(testPayload),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        return res.json({
          success: response.ok,
          status: response.status,
          statusText: response.statusText,
          payload: testPayload,
        });
      } catch (fetchError: unknown) {
        clearTimeout(timeout);
        return res.json({
          success: false,
          error: fetchError.name === "AbortError" ? "Request timed out after 10 seconds" : fetchError.message,
          payload: testPayload,
        });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to send test webhook" });
    }
  });

  router.post("/webhook/send-request", requireAuth, async (req, res) => {
    try {
      const schema = z.object({
        url: z.string().url("Please enter a valid URL"),
        method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).default("GET"),
        headers: z.record(z.string()).optional().default({}),
        body: z.string().optional(),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: parsed.error.errors[0].message });
      }

      const { url, method, headers: customHeaders, body } = parsed.data;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const startTime = Date.now();

      try {
        const fetchOptions: RequestInit = {
          method,
          headers: { "Content-Type": "application/json", ...customHeaders },
          signal: controller.signal,
        };
        if (body && method !== "GET" && method !== "DELETE") {
          fetchOptions.body = body;
        }

        const response = await fetch(url, fetchOptions);
        clearTimeout(timeout);
        const elapsed = Date.now() - startTime;

        let responseBody = "";
        try {
          responseBody = await response.text();
        } catch {
          responseBody = "(could not read response body)";
        }

        let prettyBody = responseBody;
        try {
          const parsed = JSON.parse(responseBody);
          prettyBody = JSON.stringify(parsed, null, 2);
        } catch {}

        return res.json({
          success: response.ok,
          status: response.status,
          statusText: response.statusText,
          elapsed,
          body: prettyBody,
          headers: Object.fromEntries(response.headers.entries()),
        });
      } catch (fetchError: unknown) {
        clearTimeout(timeout);
        const elapsed = Date.now() - startTime;
        const isTimeout = fetchError.name === "AbortError";
        return res.json({
          success: false,
          status: 0,
          statusText: isTimeout ? "Timeout" : "Network Error",
          elapsed,
          error: isTimeout
            ? "Request timed out after 15 seconds"
            : `Connection failed: ${fetchError.message}`,
          body: "",
        });
      }
    } catch (error) {
      res.status(500).json({ success: false, error: "Server error while sending request" });
    }
  });

  router.get("/webhook/auto-url", requireAuth, async (req, res) => {
    try {
      const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol;
      const host = (req.headers["x-forwarded-host"] as string) || req.get("host");
      const baseUrl = `${proto}://${host}`;
      return res.json({ url: `${baseUrl}/api/webhook/collect` });
    } catch {
      res.status(500).json({ message: "Failed to get auto URL" });
    }
  });

  router.post("/webhook/collect", async (req, res) => {
    try {
      const apiToken = req.headers["x-api-token"] as string;
      if (!apiToken) return res.status(401).json({ message: "Missing X-API-Token header" });

      const [user] = await db.select().from(users).where(eq(users.uniqueCode, apiToken));
      if (!user) return res.status(401).json({ message: "Invalid API token" });

      const body = req.body || {};
      const data = body.data || {};

      await db.insert(webhookLogs).values({
        userId: user.id,
        event: body.event || "unknown",
        messageId: data.message_id || null,
        number: data.number || null,
        cli: data.cli || null,
        content: data.content || null,
        range: data.range || null,
        provider: data.provider || null,
        receivedAt: data.received_at || null,
        rawPayload: JSON.stringify(body),
      });

      return res.json({ received: true, timestamp: new Date().toISOString() });
    } catch (error) {
      res.status(500).json({ message: "Failed to collect webhook" });
    }
  });

  router.get("/webhook/logs", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const logs = await db
        .select()
        .from(webhookLogs)
        .where(eq(webhookLogs.userId, userId))
        .orderBy(desc(webhookLogs.createdAt))
        .limit(limit);
      return res.json(logs);
    } catch {
      res.status(500).json({ message: "Failed to get webhook logs" });
    }
  });
}

export async function dispatchWebhook(webhookUrl: string, apiToken: string, payload: object) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Token": apiToken,
        "X-Webhook-Source": "sms-platform",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
  } catch {
  }
}
