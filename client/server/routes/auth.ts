import { Router } from "express";
import { loginSchema, registerWithCodeSchema } from "@shared/schema";
import { storage } from "../storage";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { auditLog } from "../utils/audit-logger";

import { getClientIp } from "../utils/network";

export function registerAuthRoutes(router: Router) {
  router.post("/register", async (req, res) => {
    // Registration is strictly disabled by administrator for security.
    return res.status(403).json({ message: "Registration is strictly disabled by administrator." });
  });

  router.post("/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const loginIp = getClientIp(req);
      const loginUa = req.headers['user-agent'] || '';

      // [DEBUG] Log headers and detected IP for diagnosis
      console.log(`[AUTH] Login attempt: user=${data.username} | Detected IP=${loginIp} | Headers=${JSON.stringify(req.headers)}`);

      // تحديد الحدود القصوى
      const MAX_ATTEMPTS_PER_USER = 20; // 20 محاولة لكل مستخدم
      const MAX_ATTEMPTS_PER_IP = 50;   // 50 محاولة لكل IP (حماية من الهجمات العنقودية)

      // التحقق من محاولات المستخدم
      const userAttempts = await storage.getFailedLoginAttemptsByUsername(data.username, 15);
      if (userAttempts >= MAX_ATTEMPTS_PER_USER) {
        try {
          await storage.createFailedLoginLog({
            usernameAttempted: data.username,
            ipAddress: loginIp,
            userAgent: loginUa,
            failureReason: "User Blocked (Too Many Attempts)",
            attemptsCount: userAttempts + 1,
            isBlocked: true,
          });
        } catch (e) { /* ignore */ }
        await auditLog(req, "login_failed", `User blocked: ${data.username}`, "failure");
        return res.status(429).json({ 
          message: `User ${data.username} has too many failed attempts. Please try again after 15 minutes.` 
        });
      }

      // التحقق من محاولات IP (حماية إضافية)
      const ipAttempts = await storage.getFailedLoginAttemptsByIp(loginIp, 15);
      if (ipAttempts >= MAX_ATTEMPTS_PER_IP) {
        try {
          await storage.createFailedLoginLog({
            usernameAttempted: data.username,
            ipAddress: loginIp,
            userAgent: loginUa,
            failureReason: "IP Blocked (Too Many Attempts)",
            attemptsCount: ipAttempts + 1,
            isBlocked: true,
          });
        } catch (e) { /* ignore */ }
        await auditLog(req, "login_failed", `IP blocked: ${data.username}`, "failure");
        return res.status(429).json({ 
          message: "Too many attempts from this network. Please try again after 15 minutes." 
        });
      }

      let user = await storage.getUserByUsername(data.username) || await storage.getUserByEmail(data.username);
      if (!user) {
        user = await storage.getUserByUsername(`${data.username} support`);
      }
      if (user) {
        const isValidPassword = await bcrypt.compare(data.password, user.password);
        if (!isValidPassword) {
          try {
            const ua = req.headers['user-agent'] || '';
            const ip = getClientIp(req);
            await storage.createLoginHistory({
              userId: user.id,
              username: user.username || user.email,
              role: user.role || 'user',
              ipAddress: ip,
              userAgent: ua,
              device: /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop',
              browser: ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/)?.[0] || 'Unknown',
              os: ua.match(/(Windows|Mac OS|Linux|Android|iOS)[^;)]*/)?.[0] || 'Unknown',
              status: 'failed',
            });
          } catch (e) { /* ignore login history errors */ }
          try {
            await storage.createFailedLoginLog({
              usernameAttempted: data.username,
              userId: user.id,
              ipAddress: loginIp,
              userAgent: loginUa,
              failureReason: "Password Incorrect",
              attemptsCount: userAttempts + 1,
            });
          } catch (e) { /* ignore */ }
          await auditLog(req, "login_failed", `Wrong password for user: ${data.username}`, "failure");
          return res.status(401).json({ message: "Invalid credentials", code: "invalid_password" });
        }
        if (user.role === "sub_admin" && user.activeFrom && user.activeTo) {
          const now = new Date();
          const currentMinutes = now.getHours() * 60 + now.getMinutes();
          const [fromH, fromM] = user.activeFrom.split(":").map(Number);
          const [toH, toM] = user.activeTo.split(":").map(Number);
          const fromMinutes = fromH * 60 + fromM;
          const toMinutes = toH * 60 + toM;
          
          let isWithinHours = false;
          if (fromMinutes <= toMinutes) {
            isWithinHours = currentMinutes >= fromMinutes && currentMinutes < toMinutes;
          } else {
            isWithinHours = currentMinutes >= fromMinutes || currentMinutes < toMinutes;
          }
          
          if (!isWithinHours) {
            let remainingMinutes: number;
            if (currentMinutes < fromMinutes) {
              remainingMinutes = fromMinutes - currentMinutes;
            } else {
              remainingMinutes = (24 * 60 - currentMinutes) + fromMinutes;
            }
            const remainingHours = Math.floor(remainingMinutes / 60);
            const remainingMins = remainingMinutes % 60;
            return res.status(403).json({ 
              message: "outside_working_hours",
              activeFrom: user.activeFrom,
              activeTo: user.activeTo,
              remainingHours,
              remainingMinutes: remainingMins,
              totalRemainingSeconds: remainingMinutes * 60
            });
          }
        }
        await storage.updateLastLogin(user.id);
        const refreshedUser = await storage.regenerateUniqueCodeIfExpired(user.id);
        const finalUser = refreshedUser || user;
        req.session.userId = finalUser.id;
        req.session.userRole = finalUser.role || "user";
        await new Promise<void>((resolve, reject) => {
          req.session.save((err) => err ? reject(err) : resolve());
        });
        try {
          const ua = req.headers['user-agent'] || '';
          const ip = getClientIp(req);
          await storage.createLoginHistory({
            userId: finalUser.id,
            username: finalUser.username || finalUser.email,
            role: finalUser.role || 'user',
            ipAddress: ip,
            userAgent: ua,
            device: /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop',
            browser: ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/)?.[0] || 'Unknown',
            os: ua.match(/(Windows|Mac OS|Linux|Android|iOS)[^;)]*/)?.[0] || 'Unknown',
            status: 'success',
          });
        } catch (e) { /* ignore login history errors */ }
        return res.json({ user: { ...finalUser, password: undefined } });
      }

      const client = await storage.getClientByUsername(data.username) || await storage.getClientByEmail(data.username);
      if (client) {
        const isValidPassword = await bcrypt.compare(data.password, client.password);
        if (!isValidPassword) {
          try {
            const ua = req.headers['user-agent'] || '';
            const ip = getClientIp(req);
            await storage.createLoginHistory({
              userId: client.id,
              username: client.username || client.email,
              role: 'client',
              ipAddress: ip,
              userAgent: ua,
              device: /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop',
              browser: ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/)?.[0] || 'Unknown',
              os: ua.match(/(Windows|Mac OS|Linux|Android|iOS)[^;)]*/)?.[0] || 'Unknown',
              status: 'failed',
            });
          } catch (e) { /* ignore login history errors */ }
          try {
            await storage.createFailedLoginLog({
              usernameAttempted: data.username,
              userId: client.id,
              ipAddress: loginIp,
              userAgent: loginUa,
              failureReason: "Password Incorrect",
              attemptsCount: userAttempts + 1,
            });
          } catch (e) { /* ignore */ }
          await auditLog(req, "login_failed", `Wrong password for client: ${data.username}`, "failure");
          return res.status(401).json({ message: "Invalid credentials", code: "invalid_password" });
        }
        if (client.status === "disabled") {
          return res.status(403).json({ message: "Account is disabled", code: "account_disabled" });
        }
        req.session.userId = client.id;
        req.session.userRole = "client";
        try {
          const ua = req.headers['user-agent'] || '';
          const ip = getClientIp(req);
          await storage.createLoginHistory({
            userId: client.id,
            username: client.username || client.email,
            role: 'client',
            ipAddress: ip,
            userAgent: ua,
            device: /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop',
            browser: ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/)?.[0] || 'Unknown',
            os: ua.match(/(Windows|Mac OS|Linux|Android|iOS)[^;)]*/)?.[0] || 'Unknown',
            status: 'success',
          });
        } catch (e) { /* ignore login history errors */ }
        return res.json({ user: { 
          id: client.id, 
          email: client.email, 
          firstName: client.name || client.username, 
          secondName: "", 
          role: "client", 
          username: client.username,
          contact: client.contact,
          skype: client.skype,
          balance: client.balance,
          status: client.status,
          agentId: client.agentId,
          profilePicture: (client as any).profilePicture || null,
        }});
      }

      try {
        await storage.createFailedLoginLog({
          usernameAttempted: data.username,
          ipAddress: loginIp,
          userAgent: loginUa,
          failureReason: "Username Not Found",
          attemptsCount: userAttempts + 1,
        });
      } catch (e) { /* ignore */ }
      await auditLog(req, "login_failed", `Username not found: ${data.username}`, "failure");
      return res.status(401).json({ message: "Invalid credentials", code: "username_not_found" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("LOGIN_ERROR:", error); res.status(500).json({ message: "Login failed" });
    }
  });

  router.post("/logout", async (req, res) => {
    const userId = req.session?.userId;
    const userRole = req.session?.userRole;
    if (userId) {
      try {
        const ua = req.headers['user-agent'] || '';
        const ip = getClientIp(req);
        let username = '';
        if (userRole === 'client') {
          const client = await storage.getClient(userId);
          username = client?.username || client?.email || '';
        } else {
          const user = await storage.getUser(userId);
          username = user?.username || user?.email || '';
        }
        await storage.createLoginHistory({
          userId,
          username,
          role: userRole || 'user',
          ipAddress: ip,
          userAgent: ua,
          device: /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop',
          browser: ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/)?.[0] || 'Unknown',
          os: ua.match(/(Windows|Mac OS|Linux|Android|iOS)[^;)]*/)?.[0] || 'Unknown',
          status: 'logout',
        });
      } catch (e) {}
    }
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to logout" });
      }
      res.clearCookie("connect.sid");
      return res.json({ message: "Logged out successfully" });
    });
  });

  router.get("/session", async (req, res) => {
    if (req.session?.userId) {
      const user = await storage.getUser(req.session.userId);
      if (user) {
        if (req.session.userRole !== user.role) {
          req.session.userRole = user.role || undefined;
        }
        return res.json({ authenticated: true, userId: req.session.userId, role: user.role });
      }
      if (req.session.userRole === "client") {
        const client = await storage.getClient(req.session.userId);
        if (client) {
          return res.json({ authenticated: true, userId: req.session.userId, role: "client" });
        }
      }
    }
    return res.json({ authenticated: false });
  });
}
