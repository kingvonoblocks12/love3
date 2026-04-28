// @ts-nocheck
import { Router } from "express";
import { storage } from "../storage";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { createUserByAdminSchema, clients } from "@shared/schema";
import { requireAuth, requireAdmin, requireAdminOrSubAdmin } from "../middleware/auth";
import { upload } from "../middleware/upload";
import { db } from "../db";
import { eq } from "drizzle-orm";

export function registerUserRoutes(router: Router) {
  router.patch("/users/:id/profile", requireAuth, async (req, res) => {
    const id = req.params.id as string;
    if (req.session.userId !== id && req.session.userRole !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }
    const { firstName, email, countryId, contact, skypeId, companyName, address } = req.body;

    const user = await storage.getUser(id);
    if (user) {
      if (email && email !== user.email) {
        const existing = await storage.getUserByEmail(email);
        if (existing && existing.id !== id) return res.status(400).json({ message: "Email already registered" });
      }
      const updated = await storage.updateUserProfile(id, { firstName, email, countryId, contact, skypeId, companyName, address });
      return res.json({ ...updated, password: undefined });
    }

    const client = await storage.getClient(id);
    if (client) {
      if (email && email !== client.email) {
        const existing = await storage.getClientByEmail(email);
        if (existing && existing.id !== id) return res.status(400).json({ message: "Email already registered" });
      }
      const updated = await storage.updateClient(id, {
        name: firstName || client.name, email: email || client.email,
        contact: contact || client.contact, skype: skypeId || client.skype,
        company: companyName || client.company, address: address || client.address,
        country: countryId || client.country,
      });
      return res.json({
        id: updated.id, firstName: updated.name || updated.username,
        email: updated.email, role: "client", username: updated.username,
        contact: updated.contact, skypeId: updated.skype,
        companyName: updated.company, address: updated.address,
      });
    }

    return res.status(404).json({ message: "User not found" });
  });

  router.post("/users/:id/profile-picture", requireAuth, upload.single("profilePicture") as any, async (req: any, res: any) => {
    const id = req.params.id as string;
    if (req.session.userId !== id && req.session.userRole !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;

    const user = await storage.getUser(id);
    if (user) {
      const updated = await storage.updateUserProfilePicture(id, base64);
      return res.json({ ...updated, password: undefined });
    }

    const client = await storage.getClient(id);
    if (client) {
      const [updated] = await db.update(clients).set({ profilePicture: base64 }).where(eq(clients.id, id)).returning();
      return res.json({ ...updated, password: undefined });
    }

    return res.status(404).json({ message: "User not found" });
  });

  router.patch("/users/:id/password", requireAuth, async (req, res) => {
    const id = req.params.id as string;
    if (req.session.userId !== id && req.session.userRole !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }
    const { currentPassword, newPassword } = req.body;

    const user = await storage.getUser(id);
    if (user) {
      if (!await bcrypt.compare(currentPassword, user.password)) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      await storage.updateUserPassword(id, await bcrypt.hash(newPassword, 10));
      return res.json({ message: "Password updated successfully" });
    }

    const client = await storage.getClient(id);
    if (client) {
      if (!await bcrypt.compare(currentPassword, client.password)) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      await db.update(clients).set({ password: await bcrypt.hash(newPassword, 10) }).where(eq(clients.id, id));
      return res.json({ message: "Password updated successfully" });
    }

    return res.status(404).json({ message: "User not found" });
  });

  router.post("/admin/users", requireAdmin, async (req, res) => {
    const data = createUserByAdminSchema.parse({ ...req.body, createdBy: req.body.createdBy || req.session.userId });
    const cleanEmail = data.email?.trim() || null;

    if (cleanEmail) {
      const existing = await storage.getUserByEmail(cleanEmail);
      if (existing) return res.status(400).json({ message: "Email already registered" });
    }
    if (data.username?.trim()) {
      const existing = await storage.getUserByUsername(data.username);
      if (existing) return res.status(400).json({ message: "Username already taken" });
    }

    const role = data.role || "agent";
    if (role === "admin") {
      return res.status(403).json({ message: "Creating another admin is not allowed" });
    }

    const user = await storage.createUserByAdmin({ ...data, role, email: cleanEmail, password: await bcrypt.hash(data.password, 10) });
    return res.json({ user: { ...user, password: undefined } });
  });

  router.post("/admin/users/:id/balance", requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { amount, currency, description } = req.body;
    
    const user = await storage.getUser(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const balanceField = `${currency.toLowerCase()}Balance` as keyof typeof user;
    const currentBalance = parseFloat(user[balanceField] as string || "0");
    const newBalance = (currentBalance + parseFloat(amount)).toFixed(2);

    const updated = await storage.updateUserByAdmin(id, { [balanceField]: newBalance });
    await auditLog(req, "balance_updated", `Admin adjusted ${user.username}'s ${currency} balance by ${amount}. New balance: ${newBalance}`, "success");
    
    return res.json({ ...updated, password: undefined });
  });

  router.get("/admin/users/:adminId", requireAdmin, async (req, res) => {
    const users = await storage.getUsersByAdmin(req.params.adminId as string);
    // Allow seeing testers too
    return res.json(users.filter(u => u.role !== "sub_admin" && u.role !== "admin").map(u => ({ ...u, password: undefined })));
  });

  router.put("/admin/users/:id", requireAdmin, async (req, res) => {
    const { adminId, ...data } = req.body;
    if (data.password?.trim()) data.password = await bcrypt.hash(data.password, 10);
    else delete data.password;
    const user = await storage.updateUserByAdmin(req.params.id as string, data);
    return res.json({ ...user, password: undefined });
  });

  // ✅ Intentional try-catch: "protected" users throw a specific error that maps to 403
  router.delete("/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteUser(req.params.id as string);
      return res.json({ success: true });
    } catch (error: unknown) {
      if (error?.message?.includes("protected")) return res.status(403).json({ message: error.message });
      throw error; // re-throw unhandled errors to global handler
    }
  });

  // ✅ Intentional try-catch: same reason as above
  router.post("/admin/users/bulk-delete", requireAdmin, async (req, res) => {
    try {
      await storage.deleteUsers(req.body.ids);
      return res.json({ success: true });
    } catch (error: unknown) {
      if (error?.message?.includes("protected")) return res.status(403).json({ message: error.message });
      throw error;
    }
  });

  router.get("/admin/system-accounts", requireAdmin, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });
    const allUsers = await storage.getUsers();
    return res.json(allUsers.filter(u => u.role === "sub_admin" && u.createdBy === sessionUserId).map(u => ({ ...u, password: undefined })));
  });

  router.post("/admin/system-accounts", requireAdmin, async (req, res) => {
    const sessionUserId = req.session.userId;
    if (!sessionUserId) return res.status(401).json({ message: "Unauthorized" });

    const { username, password, firstName, secondName, email, phone, activeFrom, activeTo } = req.body;
    if (!username || !password) return res.status(400).json({ message: "Username and password are required" });

    const fullUsername = `${username} support`;
    if (await storage.getUserByUsername(fullUsername)) return res.status(400).json({ message: "Username already taken" });

    const cleanEmail = email?.trim() || null;
    if (cleanEmail && await storage.getUserByEmail(cleanEmail)) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const timeRegex = /^\d{2}:\d{2}$/;
    const user = await storage.createUserByAdmin({
      firstName: firstName || username, secondName: secondName || "",
      email: cleanEmail, password: await bcrypt.hash(password, 10),
      username: fullUsername, role: "sub_admin",
      createdBy: sessionUserId, isActive: true, verified: true,
      phone: phone || null,
      activeFrom: activeFrom && timeRegex.test(activeFrom) ? activeFrom : null,
      activeTo: activeTo && timeRegex.test(activeTo) ? activeTo : null,
    });
    return res.json({ user: { ...user, password: undefined } });
  });

  router.put("/admin/system-accounts/:id", requireAdmin, async (req, res) => {
    const targetUser = await storage.getUser(req.params.id as string);
    if (!targetUser || targetUser.role !== "sub_admin" || targetUser.createdBy !== req.session.userId) {
      return res.status(404).json({ message: "System account not found" });
    }

    const { password, phone, firstName, secondName, email, activeFrom, activeTo } = req.body;
    const timeRegex = /^\d{2}:\d{2}$/;
    const updateData: Record<string, unknown> = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (secondName !== undefined) updateData.secondName = secondName;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone || null;
    if (activeFrom !== undefined) updateData.activeFrom = activeFrom && timeRegex.test(activeFrom) ? activeFrom : null;
    if (activeTo !== undefined) updateData.activeTo = activeTo && timeRegex.test(activeTo) ? activeTo : null;
    if (password?.trim()) updateData.password = await bcrypt.hash(password, 10);

    const user = await storage.updateUserByAdmin(req.params.id as string, updateData);
    return res.json({ ...user, password: undefined });
  });

  router.delete("/admin/system-accounts/:id", requireAdmin, async (req, res) => {
    const targetUser = await storage.getUser(req.params.id as string);
    if (!targetUser || targetUser.role !== "sub_admin" || targetUser.createdBy !== req.session.userId) {
      return res.status(404).json({ message: "System account not found" });
    }
    await storage.deleteUser(req.params.id as string);
    return res.json({ success: true });
  });

  router.get("/admin/all-users", requireAdminOrSubAdmin, async (req, res) => {
    const users = await storage.getUsers();
    // Admin sees everything except other admins (to keep it clean and focused)
    // Actually, show agents and testers
    return res.json(users.filter(u => u.role === "agent" || u.role === "tester").map(u => ({ ...u, password: undefined })));
  });

  router.get("/admin/recently-active-users", requireAdmin, async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 10;
    const recentUsers = await storage.getRecentlyActiveUsers(limit);
    return res.json(recentUsers.filter(u => u.role !== "sub_admin").map(u => ({ ...u, password: undefined })));
  });
}
