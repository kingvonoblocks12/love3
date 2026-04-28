import { storage } from "../storage";

export interface ForwardingMessagePayload {
  message_id: string;
  number: string;
  cli: string | null;
  content: string | null;
  received_at: Date | string | null;
  range: string | null;
  provider: string | null;
}

export async function triggerHttpForwarding(
  agentId: string,
  payload: ForwardingMessagePayload
): Promise<void> {
  try {
    const rules = await storage.getHttpForwardingRulesByAgent(agentId);
    if (!rules.length) return;

    const webhookPayload = {
      event: "message_received",
      timestamp: new Date().toISOString(),
      data: payload,
    };

    for (const rule of rules) {
      if (!rule.active) continue;
      try {
        let extraHeaders: Record<string, string> = {};
        try { extraHeaders = JSON.parse(rule.headers || "{}"); } catch {}
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const isGet = (rule.method || "POST").toUpperCase() === "GET";
        try {
          await fetch(rule.url, {
            method: (rule.method || "POST").toUpperCase(),
            headers: {
              "Content-Type": "application/json",
              "X-Webhook-Source": "mgs-penel",
              ...extraHeaders,
            },
            ...(isGet ? {} : { body: JSON.stringify(webhookPayload) }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeout);
        }
      } catch {}
    }
  } catch {}
}
