import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface SmsMessage {
  id: string;
  number: string;
  cllr: string;
  content: string;
  time: string;
  cause: string;
}

interface UnreadData {
  total: number;
  breakdown: Record<string, number>;
  recentSmsMessages?: SmsMessage[];
  timestamp: number;
}

const POLL_INTERVAL = 30000;
const NOTIF_USER_KEY = "express_notif_user_id";

// ─── Helpers to track which user enabled notifications ────────────────────────
function getNotifUserId(): string | null {
  try { return localStorage.getItem(NOTIF_USER_KEY); } catch { return null; }
}
function setNotifUserId(id: string | null) {
  try {
    if (id) localStorage.setItem(NOTIF_USER_KEY, id);
    else localStorage.removeItem(NOTIF_USER_KEY);
  } catch {}
}

// ─── Service Worker Registration ──────────────────────────────────────────────
let swRegistration: ServiceWorkerRegistration | null = null;

async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    swRegistration = reg;
    return reg;
  } catch (e) {
    console.warn("[SW] Registration failed:", e);
    return null;
  }
}

// ─── Send notification via SW (falls back to Notification API) ────────────────
async function sendNotification(
  title: string,
  body: string,
  tag?: string,
  url?: string
) {
  const permission = Notification.permission;
  if (permission !== "granted") return;

  // Try Service Worker first (works on mobile, shows in system bar)
  const reg = swRegistration || (await registerSW());
  if (reg && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "SHOW_NOTIFICATION",
      title,
      body,
      icon: "/express-logo.png",
      tag: tag || "mgs-penel-" + Date.now(),
      url: url || "/",
    });
    return;
  }

  // If SW controller not ready yet, use registration.showNotification
  if (reg) {
    try {
      await reg.showNotification(title, {
        body,
        icon: "/express-logo.png",
        badge: "/express-logo.png",
        tag: tag || "mgs-penel-" + Date.now(),
        requireInteraction: false,
        vibrate: [200, 100, 200],
        data: { url: url || "/" },
      } as NotificationOptions);
      return;
    } catch {}
  }

  // Last resort: plain Notification API
  try {
    const n = new Notification(title, {
      body,
      icon: "/express-logo.png",
      tag: tag || "mgs-penel-" + Date.now(),
    });
    n.onclick = () => { window.focus(); n.close(); };
    setTimeout(() => n.close(), 9000);
  } catch (e) {
    console.warn("[notifications] Notification API failed:", e);
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useNotifications() {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );
  const [unread, setUnread] = useState(0);
  const [breakdown, setBreakdown] = useState<Record<string, number>>({});
  const [recentSmsMessages, setRecentSmsMessages] = useState<SmsMessage[]>([]);

  // -1 = baseline not yet established (first fetch after login)
  const baselineRef = useRef<number>(-1);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchUnread = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/notifications/unread", { credentials: "include" });
      if (!res.ok) return;
      const data: UnreadData = await res.json();

      setUnread(data.total);
      setBreakdown(data.breakdown);
      if (data.recentSmsMessages) setRecentSmsMessages(data.recentSmsMessages);

      if (baselineRef.current === -1) {
        // First fetch after login → set baseline silently (no notification)
        baselineRef.current = data.total;
        return;
      }

      if (data.total > baselineRef.current) {
        // Only fire browser notifications if this specific user enabled them
        const notifUserId = getNotifUserId();
        const canNotify = notifUserId && user && notifUserId === (user as any).id;

        if (canNotify) {
          const msgs = data.recentSmsMessages || [];

          if (msgs.length > 0) {
            // Rich notification with actual message content
            const lines: string[] = [];
            for (const m of msgs.slice(0, 2)) {
              const from = m.cllr || "غير معروف";
              const to = m.number || "";
              const text = m.content
                ? m.content.length > 70 ? m.content.substring(0, 70) + "…" : m.content
                : "—";
              lines.push(`📱 ${from} ← ${to}\n💬 ${text}`);
            }
            if (msgs.length > 2) lines.push(`... و${msgs.length - 2} رسالة أخرى`);
            await sendNotification(
              "📩 رسالة SMS جديدة — Express sms",
              lines.join("\n\n"),
              "sms-cdr",
              "/sms-cdr"
            );
          } else {
            // Fallback generic notification
            const parts: string[] = [];
            if (data.breakdown.smsCdr) parts.push(`${data.breakdown.smsCdr} رسالة SMS جديدة`);
            if (data.breakdown.supportChat) parts.push(`${data.breakdown.supportChat} رسالة دعم فني`);
            if (data.breakdown.creditRequests) parts.push(`${data.breakdown.creditRequests} طلب رصيد`);
            if (data.breakdown.httpIncoming) parts.push(`${data.breakdown.httpIncoming} HTTP واردة`);
            if (data.breakdown.inactivity) parts.push(`${data.breakdown.inactivity} إشعار نشاط`);
            await sendNotification(
              "🔔 Express sms — إشعار جديد",
              parts.join("\n")
            );
          }
        }
      }

      baselineRef.current = data.total;
    } catch (e) {
      console.warn("[notifications] fetch error:", e);
    }
  }, [user]);

  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof Notification === "undefined") return "denied";

    // If already granted, just register this user as the notification owner
    if (Notification.permission === "granted") {
      if (user) setNotifUserId((user as any).id);
      setPermission("granted");
      return "granted";
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result === "granted") {
        // Store this specific user as the one who enabled notifications
        if (user) setNotifUserId((user as any).id);

        // Ensure SW is registered
        await registerSW();

        // Show confirmation notification
        await sendNotification(
          "✅ Express sms — الإشعارات مفعّلة",
          "ستصلك إشعارات فورية عند وصول رسائل SMS جديدة",
          "express-welcome"
        );

        // Reset baseline so next poll is fresh
        baselineRef.current = -1;
        fetchUnread();
      }

      return result;
    } catch {
      return "denied";
    }
  }, [fetchUnread, user]);

  const disableNotifications = useCallback(() => {
    // Remove this user's notification ownership
    const notifUserId = getNotifUserId();
    if (user && notifUserId === (user as any).id) {
      setNotifUserId(null);
    }
    setPermission("default");
  }, [user]);

  const dismiss = useCallback(() => {
    baselineRef.current = unread;
    setUnread(0);
    setBreakdown({});
    setRecentSmsMessages([]);
  }, [unread]);

  useEffect(() => {
    if (!user) return;

    // Sync permission state
    if (typeof Notification !== "undefined") {
      setPermission(Notification.permission);
    }

    // Register SW on startup (no-op if already registered)
    registerSW();

    // Initial fetch (establishes baseline)
    fetchUnread();

    // Poll every 30 seconds
    intervalRef.current = setInterval(fetchUnread, POLL_INTERVAL);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [user, fetchUnread]);

  // Whether notifications are actively enabled for the current logged-in user
  const notificationsEnabledForCurrentUser =
    permission === "granted" &&
    !!user &&
    getNotifUserId() === (user as any).id;

  return {
    unread,
    breakdown,
    recentSmsMessages,
    permission,
    notificationsEnabledForCurrentUser,
    requestPermission,
    disableNotifications,
    dismiss,
    refresh: fetchUnread,
  };
}
