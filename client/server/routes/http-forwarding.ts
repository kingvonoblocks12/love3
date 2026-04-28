// @ts-nocheck
import type { Router, Request, Response } from "express";
import { storage } from "../storage";
import { insertHttpForwardingRuleSchema } from "@shared/schema";
import { z } from "zod";

export function registerHttpForwardingRoutes(router: Router) {
  router.get("/", async (req: Request, res: Response) => {
    try {
      const rules = await storage.getHttpForwardingRules();
      return res.json(rules);
    } catch {
      res.status(500).json({ message: "Failed to fetch forwarding rules" });
    }
  });

  router.post("/", async (req: Request, res: Response) => {
    try {
      const data = insertHttpForwardingRuleSchema.parse(req.body);
      const rule = await storage.createHttpForwardingRule(data);
      return res.json(rule);
    } catch (e: any) {
      if (e instanceof z.ZodError) return res.status(400).json({ message: e.errors[0].message });
      return res.status(500).json({ message: "Failed to create forwarding rule" });
    }
  });

  router.patch("/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const rule = await storage.updateHttpForwardingRule(id, req.body);
      if (!rule) return res.status(404).json({ message: "Rule not found" });
      return res.json(rule);
    } catch {
      res.status(500).json({ message: "Failed to update forwarding rule" });
    }
  });

  router.delete("/:id", async (req: Request, res: Response) => {
    try {
      await storage.deleteHttpForwardingRule(req.params.id);
      return res.json({ success: true });
    } catch {
      res.status(500).json({ message: "Failed to delete forwarding rule" });
    }
  });

  router.post("/test-connection", async (req: Request, res: Response) => {
    try {
      const { url, protocol = "HTTP_POST" } = req.body;
      if (!url) return res.status(400).json({ success: false, message: "URL is required" });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const testPayload = { test: true, source: "mgs-panel", timestamp: new Date().toISOString() };
      const isGet = protocol === "HTTP_GET" || protocol === "HTTP_URL";

      let fetchUrl = url;
      if (isGet) {
        const params = new URLSearchParams({ test: "true", source: "mgs-panel", ts: new Date().toISOString() });
        fetchUrl = `${url}${url.includes("?") ? "&" : "?"}${params.toString()}`;
      }

      const startTime = Date.now();
      const fetchRes = await fetch(fetchUrl, {
        method: isGet ? "GET" : "POST",
        headers: { "Content-Type": "application/json", "X-MGS-Test": "true" },
        ...(isGet ? {} : { body: JSON.stringify(testPayload) }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latency = Date.now() - startTime;

      const responseText = await fetchRes.text().catch(() => "");
      let responseData: unknown;
      try { responseData = JSON.parse(responseText); } catch { responseData = responseText; }

      return res.json({
        success: fetchRes.status < 400,
        status: fetchRes.status,
        statusText: fetchRes.statusText,
        latency,
        response: responseData,
      });
    } catch (e: any) {
      const isTimeout = e?.name === "AbortError";
      return res.json({
        success: false,
        status: 0,
        statusText: isTimeout ? "Timeout" : "Connection Failed",
        latency: 10000,
        error: isTimeout ? "Connection timed out after 10s" : (e?.message || "Failed to connect"),
      });
    }
  });

  router.post("/send-test", async (req: Request, res: Response) => {
    try {
      const { url, protocol = "HTTP_POST", count = 1, message = "Test message from Express sms" } = req.body;
      if (!url) return res.status(400).json({ message: "URL is required" });
      const sendCount = Math.min(Math.max(1, parseInt(count) || 1), 100);

      const results: { index: number; status: number; ok: boolean; latency: number; error?: string }[] = [];
      const isGet = protocol === "HTTP_GET" || protocol === "HTTP_URL";

      for (let i = 0; i < sendCount; i++) {
        const payload = {
          msg: message,
          index: i + 1,
          total: sendCount,
          from: "MGS-Test",
          to: "+0000000000",
          timestamp: new Date().toISOString(),
          source: "mgs-panel-test",
        };

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const start = Date.now();

        try {
          let fetchUrl = url;
          if (isGet) {
            const params = new URLSearchParams(Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, String(v)])));
            fetchUrl = `${url}${url.includes("?") ? "&" : "?"}${params.toString()}`;
          }
          const fetchRes = await fetch(fetchUrl, {
            method: isGet ? "GET" : "POST",
            headers: { "Content-Type": "application/json", "X-MGS-Source": "mgs-panel-test" },
            ...(isGet ? {} : { body: JSON.stringify(payload) }),
            signal: controller.signal,
          });
          clearTimeout(timeout);
          results.push({ index: i + 1, status: fetchRes.status, ok: fetchRes.status < 400, latency: Date.now() - start });
        } catch (err: unknown) {
          clearTimeout(timeout);
          results.push({ index: i + 1, status: 0, ok: false, latency: Date.now() - start, error: err?.message || "Failed" });
        }

        if (i < sendCount - 1) await new Promise(r => setTimeout(r, 80));
      }

      const successCount = results.filter(r => r.ok).length;
      const avgLatency = Math.round(results.reduce((a, r) => a + r.latency, 0) / results.length);

      return res.json({ success: true, sent: sendCount, successCount, failCount: sendCount - successCount, avgLatency, results });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to send test messages" });
    }
  });

  router.post("/send-message", async (req: Request, res: Response) => {
    try {
      const { url, method = "POST", headers = {}, payload } = req.body;
      if (!url) return res.status(400).json({ message: "URL is required" });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const isGet = method.toUpperCase() === "GET";
      const fetchRes = await fetch(isGet ? `${url}?${new URLSearchParams(payload)}` : url, {
        method: method.toUpperCase(),
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Source": "mgs-penel",
          ...headers,
        },
        ...(isGet ? {} : { body: JSON.stringify(payload) }),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const responseText = await fetchRes.text();

      let responseData: unknown;
      try { responseData = JSON.parse(responseText); } catch { responseData = responseText; }

      return res.json({
        status: fetchRes.status,
        statusText: fetchRes.statusText,
        response: responseData,
        sentAt: new Date().toISOString(),
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to send message" });
    }
  });
}
