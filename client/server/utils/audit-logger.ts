import type { Request } from "express";
import { storage } from "../storage";
import { getClientIp } from "./network";

export type AuditAction =
  | "login_success"
  | "login_failed"
  | "logout"
  | "user_created"
  | "user_updated"
  | "user_deleted"
  | "role_changed"
  | "password_changed"
  | "number_assigned"
  | "number_removed"
  | "sms_sent"
  | "credit_approved"
  | "credit_rejected"
  | "withdraw_request"
  | "provider_created"
  | "provider_updated"
  | "provider_deleted"
  | "settings_changed"
  | "permission_violation"
  | "admin_edit"
  | "bulk_operation";

export interface AuditEntry {
  userId?: string;
  role?: string;
  ip: string;
  action: AuditAction;
  details?: string;
  status: "success" | "failure";
}


export async function auditLog(
  req: Request,
  action: AuditAction,
  details?: string,
  status: "success" | "failure" = "success"
) {
  const ip = getClientIp(req);
  const userId = req.session?.userId;
  const role = req.session?.userRole || "unknown";
  const timestamp = new Date().toISOString();

  const logLine = `[AUDIT] ${timestamp} | ${action} | user=${userId || "anonymous"} | role=${role} | ip=${ip} | status=${status} | ${details || ""}`;
  console.log(logLine);

  try {
    if (action === "login_failed") {
      await storage.createFailedLoginLog({
        usernameAttempted: details || "unknown",
        ipAddress: ip,
        userAgent: req.headers["user-agent"] || "unknown",
        failureReason: "Invalid credentials",
      });
    }

    if (action === "withdraw_request" && userId) {
      await storage.createWithdrawLog({
        userId,
        action: "withdraw",
        details: details || "",
        ipAddress: ip,
        status,
      });
    }

    if (action === "permission_violation") {
      console.warn(`[SECURITY] Permission violation: user=${userId || "anonymous"} ip=${ip} details=${details}`);
    }

  } catch (err) {
    console.error("[AUDIT] Failed to persist audit log:", err);
  }
}
