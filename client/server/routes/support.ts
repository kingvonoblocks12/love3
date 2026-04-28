// @ts-nocheck
import { Router, type Request } from "express";
import { z } from "zod";
import { requireAuth, requireAdminOrSubAdmin } from "../middleware/auth";
import { ticketService } from "../services/ticket-service";
import { storage } from "../storage";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

function getParamId(req: Request, key: string = "id"): string {
  const val = req.params[key];
  return Array.isArray(val) ? val[0] : val;
}

const ALLOWED_FILE_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "application/pdf",
  "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain", "text/csv",
];
const BLOCKED_EXTENSIONS = [".exe", ".bat", ".cmd", ".sh", ".ps1", ".msi", ".com", ".scr", ".js", ".vbs", ".wsf"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const uploadDir = path.join(process.cwd(), "uploads", "tickets");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ticketUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const name = crypto.randomBytes(16).toString("hex") + ext;
      cb(null, name);
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (BLOCKED_EXTENSIONS.includes(ext)) {
      return cb(new Error("Executable files are not allowed"));
    }
    if (!ALLOWED_FILE_TYPES.includes(file.mimetype)) {
      return cb(new Error("File type not allowed"));
    }
    cb(null, true);
  },
});

export function registerSupportRoutes(router: Router) {
  router.get("/support/conversations", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      let tickets;
      if (user.role === "admin" || user.role === "tester" || user.role === "sub_admin") {
        tickets = await ticketService.getTicketsByUser(userId);
      } else {
        tickets = await ticketService.getTicketsForUserOrAgent(userId);
      }
      return res.json(tickets);
    } catch (error) {
      res.status(500).json({ message: "Failed to get tickets" });
    }
  });

  router.get("/admin/support/conversations", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const { status, archived } = req.query;
      const filters: Record<string, unknown> = {};
      if (status && status !== "all") filters.status = status;
      if (archived === "true") filters.archived = true;
      if (archived === "false") filters.archived = false;

      const tickets = await ticketService.getTickets(filters);
      const ticketsWithUsers = await Promise.all(
        tickets.map(async (ticket) => {
          const user = await storage.getUser(ticket.userId);
          const agent = ticket.assignedAgentId ? await storage.getUser(ticket.assignedAgentId) : null;
          return {
            ...ticket,
            user: user ? { ...user, password: undefined } : null,
            assignedAgent: agent ? { id: agent.id, firstName: agent.firstName, secondName: agent.secondName, username: agent.username, role: agent.role } : null,
          };
        })
      );
      return res.json(ticketsWithUsers);
    } catch (error) {
      res.status(500).json({ message: "Failed to get tickets" });
    }
  });

  router.get("/support/ticket-counts", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const user = await storage.getUser(userId);
      if (!user || (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin")) {
        return res.status(403).json({ message: "Admin access required" });
      }
      const counts = await ticketService.getTicketCounts();
      return res.json(counts);
    } catch (error) {
      res.status(500).json({ message: "Failed to get ticket counts" });
    }
  });

  router.post("/support/conversations", requireAuth, async (req, res) => {
    try {
      const { subject, priority } = req.body;
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      if (!subject || subject.trim().length === 0) {
        return res.status(400).json({ message: "Subject is required" });
      }
      if (subject.length > 200) {
        return res.status(400).json({ message: "Subject too long" });
      }

      const ticket = await ticketService.createTicket({
        userId,
        subject: subject.trim(),
        priority: priority || "medium",
      });
      return res.json(ticket);
    } catch (error) {
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  router.patch("/admin/support/conversations/:id/assign", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const { agentId } = req.body;
      if (!agentId) return res.status(400).json({ message: "Agent ID required" });

      const agent = await storage.getUser(agentId);
      if (!agent) return res.status(404).json({ message: "Agent not found" });

      const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "").split(",")[0].trim();
      const updated = await ticketService.assignTicket(getParamId(req), agentId, userId, user.username || user.email, ip);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to assign ticket" });
    }
  });

  router.patch("/admin/support/conversations/:id/status", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const { status } = req.body;
      const validStatuses = ["open", "pending", "resolved", "closed"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "").split(",")[0].trim();
      const updated = await ticketService.updateTicketStatus(getParamId(req), status, userId, user.username || user.email, ip);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update status" });
    }
  });

  router.patch("/admin/support/conversations/:id/priority", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const { priority } = req.body;
      const validPriorities = ["low", "medium", "high", "urgent"];
      if (!validPriorities.includes(priority)) {
        return res.status(400).json({ message: "Invalid priority" });
      }

      const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "").split(",")[0].trim();
      const updated = await ticketService.updateTicketPriority(getParamId(req), priority, userId, user.username || user.email, ip);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update priority" });
    }
  });

  router.patch("/admin/support/conversations/:id/archive", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const { archived } = req.body;
      const updated = await ticketService.archiveTicket(getParamId(req), !!archived);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to archive ticket" });
    }
  });

  router.patch("/admin/support/conversations/:id/mute", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const { isMuted, mutedUntil } = req.body;
      const parsedMutedUntil = mutedUntil ? new Date(mutedUntil) : null;
      const updated = await ticketService.muteTicket(getParamId(req), isMuted, parsedMutedUntil);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update mute status" });
    }
  });

  router.patch("/admin/support/conversations/:id/block", requireAdminOrSubAdmin, async (req, res) => {
    try {
      const { isBlocked } = req.body;
      const updated = await ticketService.blockTicket(getParamId(req), !!isBlocked);
      return res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update block status" });
    }
  });

  router.get("/support/messages/:conversationId", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      const convId = getParamId(req, "conversationId");
      const ticket = await ticketService.getTicketById(convId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });

      if (user) {
        if (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin") {
          if (ticket.userId !== userId && ticket.assignedAgentId !== userId) {
            return res.status(403).json({ message: "Access denied" });
          }
        }
      } else {
        return res.status(403).json({ message: "Access denied" });
      }

      const msgs = await ticketService.getMessages(convId);
      const allUsers = await storage.getUsers();
      const userMap = new Map(allUsers.map(u => [u.id, { firstName: u.firstName, secondName: u.secondName, username: u.username, role: u.role }]));

      const messageIds = msgs.map(m => m.id);
      const reactionsMap = await ticketService.getReactionsForMessages(messageIds);

      const enriched = msgs.map(msg => {
        const sender = userMap.get(msg.senderId);
        const isMasterAdmin = sender?.role === "admin";
        return {
          ...msg,
          senderName: isMasterAdmin ? "Admin" : (sender ? `${sender.firstName} ${sender.secondName}`.trim() : undefined),
          senderUsername: isMasterAdmin ? "Admin" : (sender?.username || undefined),
          senderUserRole: sender?.role || undefined,
          reactions: reactionsMap[msg.id] || [],
        };
      });
      return res.json(enriched);
    } catch (error) {
      res.status(500).json({ message: "Failed to get messages" });
    }
  });

  router.post("/support/messages", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { conversationId, content, messageType, mediaUrl } = req.body;
      if (!conversationId || !content) {
        return res.status(400).json({ message: "Conversation ID and content required" });
      }
      if (content.length > 2000) {
        return res.status(400).json({ message: "Message too long" });
      }

      const ticket = await ticketService.getTicketById(conversationId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      if (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin") {
        if (ticket.userId !== userId && ticket.assignedAgentId !== userId) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      if (ticket.isBlocked && user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin") {
        return res.status(403).json({ message: "This ticket is blocked" });
      }

      const senderRole = (user.role === "admin" || user.role === "tester" || user.role === "sub_admin") ? "admin" : user.role || "agent";

      const message = await ticketService.createMessage({
        conversationId,
        senderId: userId,
        senderRole,
        content: content.trim(),
        messageType: messageType || "text",
        mediaUrl: mediaUrl || null,
      });

      const sender = { firstName: user.firstName, secondName: user.secondName, username: user.username };
      const isMasterAdmin = user.role === "admin";
      return res.json({
        ...message,
        senderName: isMasterAdmin ? "Admin" : `${sender.firstName} ${sender.secondName}`.trim(),
        senderUsername: isMasterAdmin ? "Admin" : sender.username,
        senderUserRole: user.role,
        reactions: [],
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  router.delete("/support/messages/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await storage.getUser(userId);
      if (!user || (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const msgId = getParamId(req);
      const message = await ticketService.getMessageById(msgId);
      if (!message) return res.status(404).json({ message: "Message not found" });

      await ticketService.deleteMessage(msgId);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  router.post("/support/messages/:conversationId/read", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const count = await ticketService.markMessagesAsRead(getParamId(req, "conversationId"), userId);
      return res.json({ markedRead: count });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark messages as read" });
    }
  });

  router.post("/support/reactions", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { messageId, emoji } = req.body;
      const validEmojis = ["👍", "❤️", "🔥", "👎", "😊", "😢"];
      if (!messageId || !emoji) {
        return res.status(400).json({ message: "Message ID and emoji required" });
      }
      if (!validEmojis.includes(emoji)) {
        return res.status(400).json({ message: "Invalid emoji" });
      }

      const reaction = await ticketService.addReaction({ messageId, userId, emoji });
      return res.json(reaction);
    } catch (error) {
      res.status(500).json({ message: "Failed to add reaction" });
    }
  });

  router.delete("/support/reactions", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { messageId, emoji } = req.body;
      if (!messageId || !emoji) {
        return res.status(400).json({ message: "Message ID and emoji required" });
      }

      await ticketService.removeReaction(messageId, userId, emoji);
      return res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove reaction" });
    }
  });

  router.post("/support/upload/:ticketId", requireAuth, ticketUpload.single("file"), async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const file = req.file;
      if (!file) return res.status(400).json({ message: "No file uploaded" });

      const ticketId = getParamId(req, "ticketId");
      const ticket = await ticketService.getTicketById(ticketId);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      if (user.role !== "admin" && user.role !== "tester" && user.role !== "sub_admin") {
        if (ticket.userId !== userId && ticket.assignedAgentId !== userId) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const fileUrl = `/uploads/tickets/${file.filename}`;
      const attachment = await ticketService.createAttachment({
        ticketId,
        messageId: null,
        fileName: file.originalname,
        fileSize: file.size,
        fileType: file.mimetype,
        url: fileUrl,
        uploadedBy: userId,
      });

      return res.json(attachment);
    } catch (error: unknown) {
      if (error.message?.includes("File type") || error.message?.includes("Executable")) {
        return res.status(400).json({ message: error.message });
      }
      return res.status(500).json({ message: "Failed to upload file" });
    }
  });

  router.get("/support/attachments/:ticketId", requireAuth, async (req, res) => {
    try {
      const attachments = await ticketService.getAttachments(getParamId(req, "ticketId"));
      return res.json(attachments);
    } catch (error) {
      res.status(500).json({ message: "Failed to get attachments" });
    }
  });

  router.get("/support/sla-config", requireAuth, async (_req, res) => {
    res.json(ticketService.getSlaConfig());
  });

  router.get("/admin/support/sla-breaches", requireAdminOrSubAdmin, async (_req, res) => {
    try {
      const breaches = await ticketService.getSlaBreach();
      return res.json(breaches);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SLA breaches" });
    }
  });

  router.get("/admin/support/agents", requireAdminOrSubAdmin, async (_req, res) => {
    try {
      const allUsers = await storage.getUsers();
      const agents = allUsers
        .filter(u => u.role === "agent" || u.role === "admin" || u.role === "sub_admin" || u.role === "tester")
        .map(u => ({ id: u.id, firstName: u.firstName, secondName: u.secondName, username: u.username, role: u.role, email: u.email }));
      return res.json(agents);
    } catch (error) {
      res.status(500).json({ message: "Failed to get agents" });
    }
  });
}
