import { storage } from "../storage";
import { db } from "../db";
import { loginHistory } from "@shared/schema";
import { sql } from "drizzle-orm";
import { ticketService } from "./ticket-service";

export class BackgroundWorker {
  private static instance: BackgroundWorker;
  private intervals: NodeJS.Timeout[] = [];

  private constructor() {}

  public static getInstance(): BackgroundWorker {
    if (!BackgroundWorker.instance) {
      BackgroundWorker.instance = new BackgroundWorker();
    }
    return BackgroundWorker.instance;
  }

  public start() {
    console.log("[worker] Starting centralized background worker system...");

    // 1. SMS Limits Enforcement (Every 30 seconds)
    this.addInterval(async () => {
      try {
        await storage.enforceAllLimits();
      } catch (e) {
        console.error("[worker] Limit enforcement error:", e);
      }
    }, 30 * 1000);

    // 2. SLA Breach Detection (Every 5 minutes)
    this.addInterval(async () => {
      try {
        const breaches = await ticketService.getSlaBreach();
        if (breaches.length > 0) {
          console.log(`[worker] Detected ${breaches.length} SLA breach(es).`);
        }
      } catch (e) {
        console.error("[worker] SLA breach check error:", e);
      }
    }, 5 * 60 * 1000);

    // 3. Login History Cleanup (Daily)
    this.addInterval(async () => {
      try {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        await db.delete(loginHistory).where(sql`${loginHistory.createdAt} < ${oneMonthAgo}`);
        console.log("[worker] Login history cleanup completed.");
      } catch (e) {
        console.error("[worker] History cleanup error:", e);
      }
    }, 24 * 60 * 60 * 1000);

    // 4. Agent Inactivity Check (Every 6 hours)
    this.addInterval(async () => {
      await this.checkAgentInactivity();
    }, 6 * 60 * 60 * 1000);

    console.log("[worker] All background tasks initialized successfully.");
  }

  private addInterval(fn: () => Promise<void>, ms: number) {
    const interval = setInterval(fn, ms);
    this.intervals.push(interval);
    // Optional: Run immediately on start (uncomment if desired)
    // fn().catch(err => console.error("[worker] Initial run error:", err));
  }

  public stop() {
    this.intervals.forEach(clearInterval);
    this.intervals = [];
    console.log("[worker] Background worker system stopped.");
  }

  private async checkAgentInactivity() {
    try {
      const sevenDayAgents = await storage.getInactiveAgents(7);
      for (const agent of sevenDayAgents) {
        const existing = await storage.getInactivityNotificationByType(agent.id, "first_warning");
        if (!existing) {
          const lastLoginDate = agent.lastLogin ? new Date(agent.lastLogin) : new Date();
          const inactiveDays = Math.floor((Date.now() - lastLoginDate.getTime()) / (1000 * 60 * 60 * 24));
          await storage.createInactivityNotification({
            userId: agent.id,
            type: "first_warning",
            title: "Inactivity Notice",
            message: `Dear ${agent.firstName}, we noticed you haven't been active for ${inactiveDays} days. We encourage you to log in and check your account to stay updated with the latest activities and opportunities.`,
            inactiveDays,
          });
        }
      }

      const tenDayAgents = await storage.getInactiveAgents(10);
      for (const agent of tenDayAgents) {
        const firstWarning = await storage.getInactivityNotificationByType(agent.id, "first_warning");
        if (!firstWarning) continue;

        const secondWarning = await storage.getInactivityNotificationByType(agent.id, "second_warning");
        if (!secondWarning) {
          const lastLoginDate = agent.lastLogin ? new Date(agent.lastLogin) : new Date();
          const inactiveDays = Math.floor((Date.now() - lastLoginDate.getTime()) / (1000 * 60 * 60 * 24));
          await storage.createInactivityNotification({
            userId: agent.id,
            type: "second_warning",
            title: "Final Warning - Account at Risk",
            message: `Dear ${agent.firstName}, this is your final warning. Your account has been inactive for ${inactiveDays} days. If you do not log in within the next few days, your account will be automatically suspended. Please log in immediately to prevent account suspension.`,
            inactiveDays,
          });
        }

        const suspension = await storage.getInactivityNotificationByType(agent.id, "suspension");
        if (!suspension && secondWarning) {
          const lastLoginDate = agent.lastLogin ? new Date(agent.lastLogin) : new Date();
          const inactiveDays = Math.floor((Date.now() - lastLoginDate.getTime()) / (1000 * 60 * 60 * 24));
          await storage.createInactivityNotification({
            userId: agent.id,
            type: "suspension",
            title: "Account Suspended",
            message: `Dear ${agent.firstName}, your account has been suspended due to ${inactiveDays} days of inactivity. Your account has not been deleted, but it has been deactivated. Please contact the administration to reactivate your account.`,
            inactiveDays,
          });
          await storage.setUserActive(agent.id, false);
        }
      }
    } catch (error: any) {
      console.error("[worker] Inactivity check error:", error);
    }
  }
}

export const backgroundWorker = BackgroundWorker.getInstance();
