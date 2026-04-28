import { Router } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { requireAuth } from "../middleware/auth";
import { insertClientSchema } from "@shared/schema";

export function registerClientRoutes(router: Router) {
  router.get("/clients", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const reqUser = await storage.getUser(sessionUserId);
      if (!reqUser) {
        return res.status(401).json({ message: "User not found" });
      }
      let clientsList;
      if (reqUser.role === "admin" || reqUser.role === "tester") {
        clientsList = await storage.getClients();
      } else {
        clientsList = await storage.getClientsByAgent(sessionUserId);
      }
      return res.json(clientsList.map(c => ({ ...c, password: undefined })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  router.post("/clients", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const reqUser = await storage.getUser(sessionUserId);
      if (!reqUser) {
        return res.status(401).json({ message: "User not found" });
      }
      const { userId, ...clientData } = req.body;
      const parseData = { ...clientData, agentId: sessionUserId };
      delete parseData.balance;
      const data = insertClientSchema.parse(parseData);
      const client = await storage.createClient(data);
      return res.json({ ...client, password: undefined });
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("Zod validation error creating client:", error.errors);
        return res.status(400).json({ message: error.errors[0].message });
      }
      const errMsg = (error as any)?.message || "";
      console.error("Failed to create client:", error);
      if (errMsg.includes("unique") || errMsg.includes("duplicate")) {
        if (errMsg.includes("username")) {
          return res.status(400).json({ message: "Username already exists" });
        }
        if (errMsg.includes("email")) {
          return res.status(400).json({ message: "Email already exists" });
        }
        return res.status(400).json({ message: "Username or email already exists" });
      }
      return res.status(500).json({ message: "Failed to create client" });
    }
  });

  router.patch("/clients/:id", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const reqUser = await storage.getUser(sessionUserId);
      if (!reqUser) {
        return res.status(401).json({ message: "User not found" });
      }
      const { userId, ...updateData } = req.body;
      const existingClient = await storage.getClient(req.params.id as string);
      if (!existingClient) {
        return res.status(404).json({ message: "Client not found" });
      }
      if (reqUser.role !== "admin" && reqUser.role !== "tester" && existingClient.agentId !== sessionUserId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const client = await storage.updateClient(req.params.id as string, updateData);
      return res.json({ ...client, password: undefined });
    } catch (error) {
      console.error("Failed to update client:", error);
      return res.status(500).json({ message: "Failed to update client" });
    }
  });

  const statusSchema = z.object({
    status: z.enum(["active", "disabled"]),
  });

  router.patch("/clients/:id/status", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const { status } = statusSchema.parse(req.body);
      const reqUser = await storage.getUser(sessionUserId);
      if (!reqUser) {
        return res.status(401).json({ message: "User not found" });
      }
      const existingClient = await storage.getClient(req.params.id as string);
      if (!existingClient) {
        return res.status(404).json({ message: "Client not found" });
      }
      if (reqUser.role !== "admin" && reqUser.role !== "tester" && existingClient.agentId !== sessionUserId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const client = await storage.updateClientStatus(req.params.id as string, status);
      return res.json({ ...client, password: undefined });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      return res.status(500).json({ message: "Failed to update client status" });
    }
  });

  router.delete("/clients/:id", requireAuth, async (req, res) => {
    try {
      const sessionUserId = req.session.userId;
      if (!sessionUserId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const reqUser = await storage.getUser(sessionUserId);
      if (!reqUser) {
        return res.status(401).json({ message: "User not found" });
      }
      const existingClient = await storage.getClient(req.params.id as string);
      if (!existingClient) {
        return res.status(404).json({ message: "Client not found" });
      }
      if (reqUser.role !== "admin" && reqUser.role !== "tester" && existingClient.agentId !== sessionUserId) {
        return res.status(403).json({ message: "Access denied" });
      }
      await storage.deleteClient(req.params.id as string);
      return res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete client:", error);
      return res.status(500).json({ message: "Failed to delete client" });
    }
  });
}
