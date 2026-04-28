// @ts-nocheck
import { db } from "../db";
import { eq, and, sql, desc, isNull } from "drizzle-orm";
import {
  supportConversations, supportMessages, messageReactions, ticketAttachments, auditLogs, users,
  type SupportConversation, type SupportMessage, type MessageReaction, type TicketAttachment,
  type InsertSupportConversation, type InsertSupportMessage, type InsertMessageReaction, type InsertTicketAttachment,
} from "@shared/schema";

const SLA_CONFIG: Record<string, { responseMinutes: number; resolutionMinutes: number }> = {
  urgent: { responseMinutes: 30, resolutionMinutes: 120 },
  high: { responseMinutes: 60, resolutionMinutes: 240 },
  medium: { responseMinutes: 240, resolutionMinutes: 1440 },
  low: { responseMinutes: 1440, resolutionMinutes: 4320 },
};

function computeSlaDeadline(priority: string, createdAt: Date): { slaDeadline: Date; slaResolutionDeadline: Date } {
  const config = SLA_CONFIG[priority] || SLA_CONFIG.medium;
  const slaDeadline = new Date(createdAt.getTime() + config.responseMinutes * 60 * 1000);
  const slaResolutionDeadline = new Date(createdAt.getTime() + config.resolutionMinutes * 60 * 1000);
  return { slaDeadline, slaResolutionDeadline };
}

function sanitizeContent(content: string): string {
  return content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export const ticketService = {
  async createTicket(data: InsertSupportConversation): Promise<SupportConversation> {
    const now = new Date();
    const priority = data.priority || "medium";
    const { slaDeadline, slaResolutionDeadline } = computeSlaDeadline(priority, now);
    const sanitizedSubject = sanitizeContent(data.subject);

    const [ticket] = await db.insert(supportConversations).values({
      ...data,
      subject: sanitizedSubject,
      priority,
      slaDeadline,
      slaResolutionDeadline,
      status: "open",
      unreadCount: 0,
      archived: false,
      updatedAt: now,
    }).returning();

    return ticket;
  },

  async getTickets(filters?: { status?: string; archived?: boolean; assignedAgentId?: string; userId?: string }): Promise<SupportConversation[]> {
    let conditions: unknown[] = [];

    if (filters?.status) {
      conditions.push(eq(supportConversations.status, filters.status));
    }
    if (filters?.archived !== undefined) {
      conditions.push(eq(supportConversations.archived, filters.archived));
    }
    if (filters?.assignedAgentId) {
      conditions.push(eq(supportConversations.assignedAgentId, filters.assignedAgentId));
    }
    if (filters?.userId) {
      conditions.push(eq(supportConversations.userId, filters.userId));
    }

    if (conditions.length > 0) {
      return db.select().from(supportConversations)
        .where(and(...conditions))
        .orderBy(desc(supportConversations.lastMessageAt));
    }
    return db.select().from(supportConversations)
      .orderBy(desc(supportConversations.lastMessageAt));
  },

  async getTicketById(id: string): Promise<SupportConversation | undefined> {
    const [ticket] = await db.select().from(supportConversations).where(eq(supportConversations.id, id));
    return ticket;
  },

  async getTicketsByUser(userId: string): Promise<SupportConversation[]> {
    return db.select().from(supportConversations)
      .where(eq(supportConversations.userId, userId))
      .orderBy(desc(supportConversations.lastMessageAt));
  },

  async getTicketsForAgent(agentId: string): Promise<SupportConversation[]> {
    return db.select().from(supportConversations)
      .where(eq(supportConversations.assignedAgentId, agentId))
      .orderBy(desc(supportConversations.lastMessageAt));
  },

  async getTicketsForUserOrAgent(userId: string): Promise<SupportConversation[]> {
    return db.select().from(supportConversations)
      .where(
        sql`${supportConversations.userId} = ${userId} OR ${supportConversations.assignedAgentId} = ${userId}`
      )
      .orderBy(desc(supportConversations.lastMessageAt));
  },

  async assignTicket(ticketId: string, agentId: string, actorUserId: string, actorUsername: string, ip?: string): Promise<SupportConversation> {
    const [updated] = await db.update(supportConversations)
      .set({ assignedAgentId: agentId, updatedAt: new Date() })
      .where(eq(supportConversations.id, ticketId))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId,
      actorUsername,
      action: "ticket_assign",
      entityType: "support_ticket",
      entityId: ticketId,
      status: "success",
      ipAddress: ip,
      details: JSON.stringify({ assignedTo: agentId }),
    });

    return updated;
  },

  async updateTicketStatus(ticketId: string, status: string, actorUserId: string, actorUsername: string, ip?: string): Promise<SupportConversation> {
    const updates: Record<string, unknown> = { status, updatedAt: new Date() };
    if (status === "closed" || status === "resolved") {
      updates.lastReplyAt = new Date();
    }

    const [updated] = await db.update(supportConversations)
      .set(updates)
      .where(eq(supportConversations.id, ticketId))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId,
      actorUsername,
      action: `ticket_${status}`,
      entityType: "support_ticket",
      entityId: ticketId,
      status: "success",
      ipAddress: ip,
    });

    return updated;
  },

  async updateTicketPriority(ticketId: string, priority: string, actorUserId: string, actorUsername: string, ip?: string): Promise<SupportConversation> {
    const ticket = await this.getTicketById(ticketId);
    if (!ticket) throw new Error("Ticket not found");

    const createdAt = ticket.createdAt || new Date();
    const { slaDeadline, slaResolutionDeadline } = computeSlaDeadline(priority, createdAt);

    const [updated] = await db.update(supportConversations)
      .set({ priority, slaDeadline, slaResolutionDeadline, updatedAt: new Date() })
      .where(eq(supportConversations.id, ticketId))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId,
      actorUsername,
      action: "ticket_priority_change",
      entityType: "support_ticket",
      entityId: ticketId,
      status: "success",
      ipAddress: ip,
      details: JSON.stringify({ newPriority: priority }),
    });

    return updated;
  },

  async archiveTicket(ticketId: string, archived: boolean): Promise<SupportConversation> {
    const [updated] = await db.update(supportConversations)
      .set({ archived, updatedAt: new Date() })
      .where(eq(supportConversations.id, ticketId))
      .returning();
    return updated;
  },

  async muteTicket(ticketId: string, isMuted: boolean, mutedUntil: Date | null): Promise<SupportConversation> {
    const [updated] = await db.update(supportConversations)
      .set({ isMuted, mutedUntil, updatedAt: new Date() })
      .where(eq(supportConversations.id, ticketId))
      .returning();
    return updated;
  },

  async blockTicket(ticketId: string, isBlocked: boolean): Promise<SupportConversation> {
    const [updated] = await db.update(supportConversations)
      .set({ isBlocked, updatedAt: new Date() })
      .where(eq(supportConversations.id, ticketId))
      .returning();
    return updated;
  },

  async getMessages(conversationId: string): Promise<SupportMessage[]> {
    return db.select().from(supportMessages)
      .where(eq(supportMessages.conversationId, conversationId))
      .orderBy(supportMessages.createdAt);
  },

  async getMessageById(id: string): Promise<SupportMessage | undefined> {
    const [msg] = await db.select().from(supportMessages).where(eq(supportMessages.id, id));
    return msg;
  },

  async createMessage(data: InsertSupportMessage): Promise<SupportMessage> {
    const sanitizedContent = sanitizeContent(data.content);
    const now = new Date();

    const [message] = await db.insert(supportMessages).values({
      ...data,
      content: sanitizedContent,
      deliveredAt: now,
    }).returning();

    await db.update(supportConversations)
      .set({
        lastMessageAt: now,
        updatedAt: now,
        lastReplyAt: (data.senderRole === "admin" || data.senderRole === "agent") ? now : undefined,
        unreadCount: sql`${supportConversations.unreadCount} + 1`,
      })
      .where(eq(supportConversations.id, data.conversationId));

    return message;
  },

  async deleteMessage(id: string): Promise<void> {
    await db.delete(messageReactions).where(eq(messageReactions.messageId, id));
    await db.delete(supportMessages).where(eq(supportMessages.id, id));
  },

  async markMessagesAsRead(conversationId: string, readerId: string): Promise<number> {
    const now = new Date();
    const result = await db.update(supportMessages)
      .set({ readAt: now })
      .where(
        and(
          eq(supportMessages.conversationId, conversationId),
          isNull(supportMessages.readAt),
          sql`${supportMessages.senderId} != ${readerId}`
        )
      )
      .returning();

    if (result.length > 0) {
      await db.update(supportConversations)
        .set({ unreadCount: 0, updatedAt: now })
        .where(eq(supportConversations.id, conversationId));
    }

    return result.length;
  },

  async addReaction(data: InsertMessageReaction): Promise<MessageReaction> {
    const existing = await db.select().from(messageReactions)
      .where(and(
        eq(messageReactions.messageId, data.messageId),
        eq(messageReactions.userId, data.userId),
        eq(messageReactions.emoji, data.emoji)
      ));

    if (existing.length > 0) {
      return existing[0];
    }

    const [reaction] = await db.insert(messageReactions).values(data).returning();
    return reaction;
  },

  async removeReaction(messageId: string, userId: string, emoji: string): Promise<void> {
    await db.delete(messageReactions)
      .where(and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
        eq(messageReactions.emoji, emoji)
      ));
  },

  async getReactionsForMessage(messageId: string): Promise<MessageReaction[]> {
    return db.select().from(messageReactions)
      .where(eq(messageReactions.messageId, messageId));
  },

  async getReactionsForMessages(messageIds: string[]): Promise<Record<string, MessageReaction[]>> {
    if (messageIds.length === 0) return {};
    const allReactions = await db.select().from(messageReactions)
      .where(sql`${messageReactions.messageId} IN (${sql.join(messageIds.map(id => sql`${id}`), sql`, `)})`);

    const grouped: Record<string, MessageReaction[]> = {};
    for (const r of allReactions) {
      if (!grouped[r.messageId]) grouped[r.messageId] = [];
      grouped[r.messageId].push(r);
    }
    return grouped;
  },

  async createAttachment(data: InsertTicketAttachment): Promise<TicketAttachment> {
    const [attachment] = await db.insert(ticketAttachments).values(data).returning();
    return attachment;
  },

  async getAttachments(ticketId: string): Promise<TicketAttachment[]> {
    return db.select().from(ticketAttachments)
      .where(eq(ticketAttachments.ticketId, ticketId))
      .orderBy(desc(ticketAttachments.createdAt));
  },

  async getTicketCounts(): Promise<Record<string, number>> {
    const all = await db.select().from(supportConversations);
    const counts: Record<string, number> = { all: 0, open: 0, pending: 0, resolved: 0, closed: 0, archived: 0 };
    for (const t of all) {
      counts.all++;
      if (t.archived) { counts.archived++; continue; }
      const st = t.status || "open";
      if (counts[st] !== undefined) counts[st]++;
    }
    return counts;
  },

  async getSlaBreach(): Promise<SupportConversation[]> {
    const now = new Date();
    return db.select().from(supportConversations)
      .where(
        and(
          sql`${supportConversations.slaDeadline} < ${now}`,
          sql`${supportConversations.status} NOT IN ('closed', 'resolved')`,
          eq(supportConversations.archived, false)
        )
      );
  },

  getSlaConfig() {
    return SLA_CONFIG;
  },
};
