// @ts-nocheck
import {
  type User, type InsertUser, type CreateUserByAdmin,
  type Country, type InsertCountry,
  type PhoneNumber, type InsertPhoneNumber,
  type Message, type InsertMessage,
  type NumberRequest, type InsertNumberRequest,
  type TestRequest, type InsertTestRequest,
  type ActivationCode, type InsertActivationCode,
  type ApiKey, type InsertApiKey,
  type SmsRange, type InsertSmsRange,
  type AgentNumberRequest, type InsertAgentNumberRequest,
  type Client, type InsertClient,
  type ApiConnection, type InsertApiConnection,
  type SupportConversation, type InsertSupportConversation,
  type SupportMessage, type InsertSupportMessage,
  type News, type InsertNews,
  type Announcement, type InsertAnnouncement,
  type TelegramBotConfig, type InsertTelegramBotConfig,
  type PaymentMethod, type InsertPaymentMethod,
  type CreditRequest, type InsertCreditRequest,
  type SmsNumber, type InsertSmsNumber,
  type SmsTestNumber, type InsertSmsTestNumber,
  type SmsProvider, type InsertSmsProvider,
  type SmppLog, type InsertSmppLog,
  type PlatformInfo, type InsertPlatformInfo,
  type SmppGatewayUser, type InsertSmppGatewayUser,
  type SmppGatewayGroup, type InsertSmppGatewayGroup,
  type SmppHttpApiKey, type InsertSmppHttpApiKey,
  type SmppDlrReport, type InsertSmppDlrReport,
  type LoginHistory, type InsertLoginHistory,
  type HttpEndpoint, type InsertHttpEndpoint,
  type HttpIncomingLog, type InsertHttpIncomingLog,
  type HttpSmppMessage, type InsertHttpSmppMessage,
  type InactivityNotification, type InsertInactivityNotification,
  type TimeSetting, type InsertTimeSetting,
  type NumberAssignmentHistory, type InsertNumberAssignmentHistory,
  type WithdrawLog, type InsertWithdrawLog,
  type FailedLoginLog, type InsertFailedLoginLog,
  type MessageOwnership, type InsertMessageOwnership,
  type AuditLog, type InsertAuditLog,
  type WithdrawRequest, type InsertWithdrawRequest,
  type MessageReaction, type InsertMessageReaction,
  type TicketAttachment, type InsertTicketAttachment,
  type ArchivedAccount, type InsertArchivedAccount,
  users, countries, phoneNumbers, messages, numberRequests, testRequests, activationCodes, apiKeys, smsRanges, agentNumberRequests, clients, apiConnections, supportConversations, supportMessages, news, announcements, telegramBotConfig, paymentMethods, creditRequests, smsNumbers, smsTestNumbers, smsProviders, smppLogs, platformInfo, smppGatewayUsers, smppGatewayGroups, smppHttpApiKeys, smppDlrReports, loginHistory, httpEndpoints, httpIncomingLogs, httpSmppMessages, inactivityNotifications, timeSettings, numberAssignmentHistory, withdrawLogs, failedLoginLogs, messageOwnership, auditLogs, withdrawRequests, messageReactions, ticketAttachments, archivedAccounts,
  httpIncomingProviders, httpIncomingMessages,
  type InsertHttpIncomingProvider, type HttpIncomingProvider, type InsertHttpIncomingMessage, type HttpIncomingMessage,
  dlrMessages,
  type InsertDlrMessage, type DlrMessage,
  httpForwardingRules,
  type InsertHttpForwardingRule, type HttpForwardingRule,
  incomingMessages,
  type InsertIncomingMessage, type IncomingMessage,
} from "@shared/schema";
import { db } from "./db";
import { eq, ne, sql, and, ilike, or, desc, gte, inArray, isNull, isNotNull } from "drizzle-orm";
import bcrypt from "bcryptjs";

function generateActivationCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function generateUniqueAgentCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'AGT-';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createUserByAdmin(user: CreateUserByAdmin): Promise<User>;
  getUsers(): Promise<User[]>;
  getUsersByAdmin(adminId: string): Promise<User[]>;
  updateUserProfile(id: string, data: { firstName?: string; email?: string; countryId?: string; contact?: string; skypeId?: string; companyName?: string; address?: string }): Promise<User>;
  updateUserProfilePicture(id: string, profilePicture: string): Promise<User>;
  updateUserPassword(id: string, password: string): Promise<void>;
  updateUserByAdmin(id: string, data: Partial<CreateUserByAdmin>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  deleteUsers(ids: string[]): Promise<void>;

  getCountries(): Promise<Country[]>;
  createCountry(country: InsertCountry): Promise<Country>;
  updateCountryNumberCount(countryId: string): Promise<void>;

  getPhoneNumbers(): Promise<PhoneNumber[]>;
  getPhoneNumbersByCountry(countryId: string): Promise<PhoneNumber[]>;
  getPhoneNumbersByUser(userId: string): Promise<PhoneNumber[]>;
  createPhoneNumber(phoneNumber: InsertPhoneNumber): Promise<PhoneNumber>;
  createPhoneNumbers(phoneNumbers: InsertPhoneNumber[]): Promise<PhoneNumber[]>;
  assignPhoneNumbersToUser(phoneNumberIds: string[], userId: string): Promise<void>;
  assignPhoneNumbersToClient(phoneNumberIds: string[], clientId: string, payout?: string): Promise<void>;

  getMessages(userId?: string): Promise<Message[]>;
  getMessagesByProvider(provider: string): Promise<Message[]>;
  getMessageDedupKeysByProvider(provider: string): Promise<Set<string>>;
  getBulkNumberRegistrationInfo(numbers: string[]): Promise<Map<string, any>>;
  isNumberRegistered(number: string): Promise<boolean>;
  getNumberRegistrationInfo(number: string): Promise<{ rangeName: string | null; rangeId: string | null; userId: string | null; payout: string | null } | null>;
  createMessage(message: InsertMessage): Promise<Message>;
  getMessageStats(userId?: string): Promise<{ today: number; yesterday: number; week: number; month: number; year: number }>;
  getChartData(userId?: string): Promise<{ day: string; count: number }[]>;
  getDashboardStats(): Promise<{ newAccounts: number; newRanges: number; estimatedProfit: number }>;

  getNumberRequests(userId?: string): Promise<NumberRequest[]>;
  getAllNumberRequests(): Promise<NumberRequest[]>;
  createNumberRequest(request: InsertNumberRequest): Promise<NumberRequest>;
  updateNumberRequestStatus(id: string, status: string): Promise<NumberRequest>;

  getTestRequests(userId?: string): Promise<TestRequest[]>;
  createTestRequest(request: InsertTestRequest): Promise<TestRequest>;

  getActivationCodes(search?: string): Promise<ActivationCode[]>;
  getActivationCodeByCode(code: string): Promise<ActivationCode | undefined>;
  createActivationCode(data: InsertActivationCode): Promise<ActivationCode>;
  markActivationCodeUsed(code: string): Promise<void>;

  // API Keys
  getApiKeys(userId?: string): Promise<ApiKey[]>;
  createApiKey(userId: string, name: string): Promise<ApiKey>;
  revokeApiKey(id: string): Promise<void>;

  // SMS Ranges
  getSmsRanges(): Promise<SmsRange[]>;
  getSmsRange(id: string): Promise<SmsRange | undefined>;
  getSmsRangesByCountry(countryId: string): Promise<SmsRange[]>;
  createSmsRange(range: InsertSmsRange): Promise<SmsRange>;
  updateSmsRange(id: string, data: Partial<InsertSmsRange>): Promise<SmsRange>;
  updateSmsRangeCounts(id: string, availableCount: number, unavailableCount: number): Promise<SmsRange>;
  unassignSmsNumbersByRange(rangeId: string): Promise<number>;
  deleteSmsRange(id: string): Promise<void>;

  // Agent Number Requests
  getAgentNumberRequests(): Promise<AgentNumberRequest[]>;
  getAgentNumberRequestsByUser(userId: string): Promise<AgentNumberRequest[]>;
  createAgentNumberRequest(request: InsertAgentNumberRequest): Promise<AgentNumberRequest>;
  updateAgentNumberRequestStatus(id: string, status: string, approvedBy?: string): Promise<AgentNumberRequest>;

  // Clients
  getClients(): Promise<Client[]>;
  getClientsByAgent(agentId: string): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  getClientByEmail(email: string): Promise<Client | undefined>;
  getClientByUsername(username: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, data: Partial<InsertClient>): Promise<Client>;
  updateClientStatus(id: string, status: string): Promise<Client>;
  deleteClient(id: string): Promise<void>;

  // Support Conversations
  getSupportConversations(): Promise<SupportConversation[]>;
  getSupportConversationsByUser(userId: string): Promise<SupportConversation[]>;
  getSupportConversation(id: string): Promise<SupportConversation | undefined>;
  createSupportConversation(conversation: InsertSupportConversation): Promise<SupportConversation>;
  updateSupportConversationStatus(id: string, status: string): Promise<SupportConversation>;
  updateSupportConversationMute(id: string, isMuted: boolean, mutedUntil: Date | null): Promise<SupportConversation>;
  updateSupportConversationBlock(id: string, isBlocked: boolean): Promise<SupportConversation>;
  
  // Support Messages
  getSupportMessages(conversationId: string): Promise<SupportMessage[]>;
  getSupportMessageById(id: string): Promise<SupportMessage | null>;
  createSupportMessage(message: InsertSupportMessage): Promise<SupportMessage>;
  deleteSupportMessage(id: string): Promise<void>;

  // API Connections
  getApiConnections(): Promise<ApiConnection[]>;
  getApiConnection(id: string): Promise<ApiConnection | undefined>;
  createApiConnection(connection: InsertApiConnection): Promise<ApiConnection>;
  updateApiConnection(id: string, data: { name: string; apiToken: string; apiUrl: string; isActive?: boolean; autoFetch?: boolean; fetchIntervalSeconds?: number }): Promise<ApiConnection>;
  updateApiConnectionStatus(id: string, status: string, lastError?: string): Promise<ApiConnection>;
  updateApiConnectionActive(id: string, isActive: boolean): Promise<ApiConnection>;
  updateApiConnectionAutoFetch(id: string, autoFetch: boolean, fetchIntervalSeconds?: number): Promise<ApiConnection>;
  updateApiConnectionFetchInfo(id: string, lastFetchedRecordDate: string, addedCount: number, totalFromApi?: number): Promise<ApiConnection>;
  getActiveAutoFetchConnections(): Promise<ApiConnection[]>;
  deleteApiConnection(id: string): Promise<void>;

  // News
  getNews(): Promise<News[]>;
  getNewsByType(type: string): Promise<News[]>;
  getNewsItem(id: string): Promise<News | undefined>;
  createNews(newsItem: InsertNews): Promise<News>;
  updateNews(id: string, newsItem: Partial<InsertNews>): Promise<News>;
  toggleNewsActive(id: string, isActive: boolean): Promise<News>;
  deleteNews(id: string): Promise<void>;

  // Announcements
  getActiveAnnouncements(): Promise<Announcement[]>;
  getAllAnnouncements(): Promise<Announcement[]>;
  createAnnouncement(a: InsertAnnouncement): Promise<Announcement>;
  updateAnnouncement(id: string, a: Partial<InsertAnnouncement>): Promise<Announcement>;
  deleteAnnouncement(id: string): Promise<void>;

  // Telegram Bot Config
  getTelegramBotConfig(): Promise<TelegramBotConfig | undefined>;
  saveTelegramBotConfig(config: InsertTelegramBotConfig): Promise<TelegramBotConfig>;
  updateTelegramBotConfig(id: string, config: Partial<InsertTelegramBotConfig>): Promise<TelegramBotConfig>;

  // Payment Methods
  getPaymentMethods(): Promise<PaymentMethod[]>;
  getActivePaymentMethods(): Promise<PaymentMethod[]>;
  getPaymentMethod(id: string): Promise<PaymentMethod | undefined>;
  createPaymentMethod(method: InsertPaymentMethod): Promise<PaymentMethod>;
  updatePaymentMethod(id: string, method: Partial<InsertPaymentMethod>): Promise<PaymentMethod>;
  togglePaymentMethodActive(id: string, isActive: boolean): Promise<PaymentMethod>;
  deletePaymentMethod(id: string): Promise<void>;

  // Credit Requests
  getCreditRequests(): Promise<CreditRequest[]>;
  getCreditRequestsByUser(userId: string): Promise<CreditRequest[]>;
  getCreditRequest(id: string): Promise<CreditRequest | undefined>;
  createCreditRequest(request: InsertCreditRequest): Promise<CreditRequest>;
  updateCreditRequestStatus(id: string, status: string): Promise<CreditRequest>;
  getUserByUniqueCode(uniqueCode: string): Promise<User | undefined>;
  regenerateUniqueCodeIfExpired(userId: string): Promise<User | undefined>;
  regenerateUniqueCode(userId: string): Promise<User | undefined>;
  updateLastLogin(userId: string): Promise<void>;
  getRecentlyActiveUsers(limit?: number): Promise<User[]>;

  // SMS Numbers
  getSmsNumbers(): Promise<SmsNumber[]>;
  getSmsNumber(id: string): Promise<SmsNumber | undefined>;
  getSmsNumbersByRange(rangeId: string): Promise<SmsNumber[]>;
  getSmsNumbersByUser(userId: string): Promise<SmsNumber[]>;
  getAllSmsNumbersByUser(userId: string): Promise<SmsNumber[]>;
  createSmsNumber(smsNumber: InsertSmsNumber): Promise<SmsNumber>;
  createSmsNumbers(smsNumbers: InsertSmsNumber[]): Promise<SmsNumber[]>;
  updateSmsNumber(id: string, data: Partial<InsertSmsNumber>): Promise<SmsNumber>;
  markSmsNumbersAsTest(ids: string[]): Promise<number>;
  getSmsNumbersByIds(ids: string[]): Promise<SmsNumber[]>;
  deleteSmsNumber(id: string): Promise<void>;
  hardDeleteSmsNumber(id: string): Promise<void>;
  deleteSmsNumbersByIds(ids: string[]): Promise<number>;
  deleteSmsNumbersByUser(userId: string): Promise<void>;
  setRangeMsgLimit(rangeId: string, limit: number): Promise<void>;
  setNumberMsgLimit(numberId: string, limit: number): Promise<void>;
  countMessagesByRange(rangeId: string): Promise<number>;
  countMessagesByNumber(number: string): Promise<number>;
  enforceMessageLimits(rangeId?: string | null, number?: string | null): Promise<void>;
  enforceAllLimits(): Promise<void>;

  // Number Assignment History
  recordNumberAssignment(userId: string, number: string, rangeId?: string, payout?: string, isTest?: boolean): Promise<NumberAssignmentHistory>;
  markNumberAssignmentRemoved(userId: string, number: string): Promise<void>;
  getNumberAssignmentsByUser(userId: string): Promise<NumberAssignmentHistory[]>;

  // SMS Test Numbers
  getSmsTestNumbers(): Promise<SmsTestNumber[]>;
  getTestPanelMessages(numberList: string[], startDate?: Date, endDate?: Date): Promise<Message[]>;
  getSmsTestNumber(id: string): Promise<SmsTestNumber | undefined>;
  createSmsTestNumber(testNumber: InsertSmsTestNumber): Promise<SmsTestNumber>;
  updateSmsTestNumber(id: string, data: Partial<InsertSmsTestNumber>): Promise<SmsTestNumber>;
  deleteSmsTestNumber(id: string): Promise<void>;

  // SMS Providers
  getSmsProviders(): Promise<SmsProvider[]>;
  getSmsProvider(id: string): Promise<SmsProvider | undefined>;
  createSmsProvider(provider: InsertSmsProvider): Promise<SmsProvider>;
  updateSmsProvider(id: string, data: Partial<InsertSmsProvider>): Promise<SmsProvider>;
  deleteSmsProvider(id: string): Promise<void>;

  // Platform Info
  getPlatformInfo(): Promise<PlatformInfo | undefined>;
  updatePlatformInfo(data: Partial<InsertPlatformInfo>): Promise<PlatformInfo>;

  // SMPP Gateway Users
  getSmppGatewayUsers(): Promise<SmppGatewayUser[]>;
  getSmppGatewayUser(id: string): Promise<SmppGatewayUser | undefined>;
  createSmppGatewayUser(user: InsertSmppGatewayUser): Promise<SmppGatewayUser>;
  updateSmppGatewayUser(id: string, data: Partial<InsertSmppGatewayUser>): Promise<SmppGatewayUser>;
  deleteSmppGatewayUser(id: string): Promise<void>;

  // SMPP Gateway Groups
  getSmppGatewayGroups(): Promise<SmppGatewayGroup[]>;
  getSmppGatewayGroup(id: string): Promise<SmppGatewayGroup | undefined>;
  createSmppGatewayGroup(group: InsertSmppGatewayGroup): Promise<SmppGatewayGroup>;
  updateSmppGatewayGroup(id: string, data: Partial<InsertSmppGatewayGroup>): Promise<SmppGatewayGroup>;
  deleteSmppGatewayGroup(id: string): Promise<void>;

  // SMPP HTTP API Keys
  getSmppHttpApiKeys(): Promise<SmppHttpApiKey[]>;
  getSmppHttpApiKey(id: string): Promise<SmppHttpApiKey | undefined>;
  getSmppHttpApiKeyByKey(apiKey: string): Promise<SmppHttpApiKey | undefined>;
  createSmppHttpApiKey(key: InsertSmppHttpApiKey): Promise<SmppHttpApiKey>;
  updateSmppHttpApiKey(id: string, data: Partial<InsertSmppHttpApiKey>): Promise<SmppHttpApiKey>;
  deleteSmppHttpApiKey(id: string): Promise<void>;

  // SMPP DLR Reports
  getSmppDlrReports(providerId?: string, limit?: number): Promise<SmppDlrReport[]>;
  createSmppDlrReport(report: InsertSmppDlrReport): Promise<SmppDlrReport>;
  clearSmppDlrReports(providerId?: string): Promise<void>;

  createLoginHistory(entry: InsertLoginHistory): Promise<LoginHistory>;
  getLoginHistory(startDate?: Date, endDate?: Date): Promise<LoginHistory[]>;
  getLoginHistoryByUser(userId: string, startDate?: Date, endDate?: Date): Promise<LoginHistory[]>;

  getHttpEndpoints(): Promise<HttpEndpoint[]>;
  getHttpEndpoint(id: string): Promise<HttpEndpoint | undefined>;
  getHttpEndpointBySlug(slug: string): Promise<HttpEndpoint | undefined>;
  createHttpEndpoint(endpoint: InsertHttpEndpoint): Promise<HttpEndpoint>;
  updateHttpEndpoint(id: string, data: Partial<InsertHttpEndpoint>): Promise<HttpEndpoint>;
  toggleHttpEndpointActive(id: string, isActive: boolean): Promise<HttpEndpoint>;
  deleteHttpEndpoint(id: string): Promise<void>;
  incrementHttpEndpointStats(id: string, success: boolean): Promise<void>;

  getHttpIncomingLogs(filters?: { endpointId?: string; endpointName?: string; status?: string; startDate?: Date; endDate?: Date; ip?: string; search?: string }): Promise<HttpIncomingLog[]>;
  createHttpIncomingLog(log: InsertHttpIncomingLog): Promise<HttpIncomingLog>;
  clearHttpIncomingLogs(endpointId?: string): Promise<void>;

  getHttpSmppMessages(filters?: { endpointId?: string; providerId?: string; status?: string }): Promise<HttpSmppMessage[]>;
  createHttpSmppMessage(msg: InsertHttpSmppMessage): Promise<HttpSmppMessage>;
  updateHttpSmppMessage(id: string, data: Partial<InsertHttpSmppMessage>): Promise<HttpSmppMessage>;

  getInactivityNotificationsByUser(userId: string): Promise<InactivityNotification[]>;
  getInactivityNotificationByType(userId: string, type: string): Promise<InactivityNotification | undefined>;
  createInactivityNotification(notification: InsertInactivityNotification): Promise<InactivityNotification>;
  getInactiveAgents(days: number): Promise<User[]>;
  setUserActive(id: string, isActive: boolean): Promise<void>;

  getHttpIncomingProviders(): Promise<HttpIncomingProvider[]>;
  getHttpIncomingProviderBySlug(slug: string): Promise<HttpIncomingProvider | undefined>;
  getHttpIncomingProvider(id: string): Promise<HttpIncomingProvider | undefined>;
  createHttpIncomingProvider(data: InsertHttpIncomingProvider): Promise<HttpIncomingProvider>;
  updateHttpIncomingProvider(id: string, data: Partial<InsertHttpIncomingProvider>): Promise<HttpIncomingProvider>;
  deleteHttpIncomingProvider(id: string): Promise<void>;
  getHttpIncomingMessages(filters?: { providerId?: string; limit?: number }): Promise<HttpIncomingMessage[]>;
  createHttpIncomingMessage(data: InsertHttpIncomingMessage): Promise<HttpIncomingMessage>;
  checkDuplicateIncomingMessage(providerId: string, uniqueId: string): Promise<boolean>;
  incrementProviderReceived(id: string, ip: string): Promise<void>;

  // DLR Messages
  getDlrMessages(filters?: { status?: string; limit?: number }): Promise<DlrMessage[]>;
  createDlrMessage(data: InsertDlrMessage): Promise<DlrMessage>;
  clearDlrMessages(): Promise<void>;

  // Incoming Messages
  getIncomingMessages(filters?: { status?: string; limit?: number }): Promise<IncomingMessage[]>;
  createIncomingMessage(data: InsertIncomingMessage): Promise<IncomingMessage>;
  clearIncomingMessages(): Promise<void>;

  // HTTP Forwarding Rules
  getHttpForwardingRules(): Promise<HttpForwardingRule[]>;
  getHttpForwardingRulesByAgent(agentId: string): Promise<HttpForwardingRule[]>;
  createHttpForwardingRule(data: InsertHttpForwardingRule): Promise<HttpForwardingRule>;
  updateHttpForwardingRule(id: string, data: Partial<InsertHttpForwardingRule>): Promise<HttpForwardingRule | undefined>;
  deleteHttpForwardingRule(id: string): Promise<void>;

  getWithdrawLogs(filters?: { userId?: string; rangeId?: string; ip?: string; startDate?: Date; endDate?: Date; search?: string }): Promise<WithdrawLog[]>;
  createWithdrawLog(log: InsertWithdrawLog): Promise<WithdrawLog>;

  getFailedLoginLogs(filters?: { ip?: string; username?: string; startDate?: Date; endDate?: Date; search?: string }): Promise<FailedLoginLog[]>;
  createFailedLoginLog(log: InsertFailedLoginLog): Promise<FailedLoginLog>;
  getFailedLoginAttemptsByIp(ip: string, sinceMinutes?: number): Promise<number>;
  getFailedLoginAttemptsByUsername(username: string, sinceMinutes?: number): Promise<number>; // ✅ الدالة الجديدة المضافة

  seedData(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(sql`LOWER(${users.email}) = LOWER(${email})`);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(sql`LOWER(${users.username}) = LOWER(${username})`);
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const uniqueCode = generateUniqueAgentCode();
    const uniqueCodeGeneratedAt = new Date();
    const result = await db.insert(users).values({ ...user, uniqueCode, uniqueCodeGeneratedAt }).returning();
    const created = result[0];
    await this.archiveAccount(created);
    return created;
  }

  async createUserByAdmin(user: CreateUserByAdmin): Promise<User> {
    const uniqueCode = generateUniqueAgentCode();
    const uniqueCodeGeneratedAt = new Date();
    const result = await db.insert(users).values({ ...user, uniqueCode, uniqueCodeGeneratedAt }).returning();
    const created = result[0];
    await this.archiveAccount(created);
    return created;
  }

  private async archiveAccount(user: User): Promise<void> {
    try {
      await db.insert(archivedAccounts).values({
        originalUserId: user.id,
        username: user.username,
        firstName: user.firstName,
        secondName: user.secondName,
        email: user.email,
        role: user.role,
        createdBy: user.createdBy,
        contact: user.contact,
        skypeId: user.skypeId,
        companyName: user.companyName,
        address: user.address,
        country: user.country,
        isActive: user.isActive,
        originalCreatedAt: user.createdAt,
      });
    } catch (err) {
      console.error("[DataCenter] Failed to archive account:", err);
    }
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async getUsersByAdmin(adminId: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.createdBy, adminId));
  }

  async updateUserProfile(id: string, data: { firstName?: string; email?: string; countryId?: string; contact?: string; skypeId?: string; companyName?: string; address?: string }): Promise<User> {
    const updateData: Record<string, unknown> = {};
    if (data.firstName !== undefined) updateData.firstName = data.firstName;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.contact !== undefined) updateData.contact = data.contact;
    if (data.skypeId !== undefined) updateData.skypeId = data.skypeId;
    if (data.companyName !== undefined) updateData.companyName = data.companyName;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.countryId) {
      const countryList = await this.getCountries();
      const selectedCountry = countryList.find(c => c.id === data.countryId || c.name === data.countryId);
      updateData.country = selectedCountry ? selectedCountry.name : data.countryId;
    }
    const result = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    return result[0];
  }

  async updateUserProfilePicture(id: string, profilePicture: string): Promise<User> {
    const result = await db.update(users).set({ profilePicture }).where(eq(users.id, id)).returning();
    return result[0];
  }

  async updateUserPassword(id: string, password: string): Promise<void> {
    await db.update(users).set({ password }).where(eq(users.id, id));
  }

  async updateUserByAdmin(id: string, data: Partial<CreateUserByAdmin>): Promise<User> {
    const result = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return result[0];
  }

  async deleteUser(id: string): Promise<void> {
    const user = await this.getUser(id);
    if (user && user.username?.toLowerCase() === "msgtest") {
      throw new Error("This account is protected and cannot be deleted");
    }
    if (user && user.email === DatabaseStorage.PROTECTED_ADMIN_EMAIL && user.role === "admin") {
      throw new Error("This admin account is protected and cannot be deleted");
    }
    await db.delete(agentNumberRequests).where(eq(agentNumberRequests.userId, id));
    await db.delete(apiKeys).where(eq(apiKeys.userId, id));
    await db.delete(creditRequests).where(eq(creditRequests.userId, id));
    await db.delete(numberRequests).where(eq(numberRequests.userId, id));
    await db.delete(testRequests).where(eq(testRequests.userId, id));
    await db.delete(news).where(eq(news.createdBy, id));
    await db.delete(loginHistory).where(eq(loginHistory.userId, id));
    await db.delete(inactivityNotifications).where(eq(inactivityNotifications.userId, id));
    const userConversations = await db.select().from(supportConversations).where(eq(supportConversations.userId, id));
    for (const conv of userConversations) {
      await db.delete(supportMessages).where(eq(supportMessages.conversationId, conv.id));
    }
    await db.delete(supportConversations).where(eq(supportConversations.userId, id));
    await db.delete(supportMessages).where(eq(supportMessages.senderId, id));
    await db.update(messages).set({ userId: null }).where(eq(messages.userId, id));
    await db.update(phoneNumbers).set({ userId: null }).where(eq(phoneNumbers.userId, id));
    const userSmsNums = await db.select().from(smsNumbers).where(and(eq(smsNumbers.userId, id), isNull(smsNumbers.deletedAt)));
    for (const n of userSmsNums) {
      await this.markNumberAssignmentRemoved(id, n.number);
    }
    await db.update(smsNumbers).set({ userId: null }).where(eq(smsNumbers.userId, id));
    await db.update(clients).set({ agentId: null }).where(eq(clients.agentId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async deleteUsers(ids: string[]): Promise<void> {
    for (const id of ids) {
      await this.deleteUser(id);
    }
  }

  async getCountries(): Promise<Country[]> {
    return db.select().from(countries);
  }

  async createCountry(country: InsertCountry): Promise<Country> {
    const result = await db.insert(countries).values(country).returning();
    return result[0];
  }

  async updateCountryNumberCount(countryId: string): Promise<void> {
    const nums = await this.getPhoneNumbersByCountry(countryId);
    const availableCount = nums.filter(n => !n.userId).length;
    await db.update(countries).set({ availableNumbers: availableCount }).where(eq(countries.id, countryId));
  }

  async getPhoneNumbers(): Promise<PhoneNumber[]> {
    return db.select().from(phoneNumbers);
  }

  async getPhoneNumbersByCountry(countryId: string): Promise<PhoneNumber[]> {
    return db.select().from(phoneNumbers).where(eq(phoneNumbers.countryId, countryId));
  }

  async getPhoneNumbersByUser(userId: string): Promise<PhoneNumber[]> {
    return db.select().from(phoneNumbers).where(eq(phoneNumbers.userId, userId));
  }

  async createPhoneNumber(phoneNumber: InsertPhoneNumber): Promise<PhoneNumber> {
    const result = await db.insert(phoneNumbers).values(phoneNumber).returning();
    return result[0];
  }

  async createPhoneNumbers(nums: InsertPhoneNumber[]): Promise<PhoneNumber[]> {
    if (nums.length === 0) return [];
    const result = await db.insert(phoneNumbers).values(nums).returning();
    return result;
  }

  async assignPhoneNumbersToUser(phoneNumberIds: string[], userId: string): Promise<void> {
    for (const id of phoneNumberIds) {
      await db.update(phoneNumbers).set({ userId }).where(eq(phoneNumbers.id, id));
    }
  }

  async assignPhoneNumbersToClient(phoneNumberIds: string[], clientId: string, payout?: string): Promise<void> {
    for (const id of phoneNumberIds) {
      const updateData: Record<string, unknown> = { clientId };
      if (payout !== undefined && payout !== "") {
        updateData.payout = payout;
      }
      await db.update(phoneNumbers).set(updateData).where(eq(phoneNumbers.id, id));
    }
  }

  async getMessages(userId?: string): Promise<Message[]> {
    if (userId) {
      return db.select().from(messages).where(eq(messages.userId, userId)).orderBy(desc(messages.time));
    }
    return db.select().from(messages).orderBy(desc(messages.time));
  }

  async getMessagesByProvider(provider: string): Promise<Message[]> {
    return db.select().from(messages)
      .where(and(eq(messages.type, 'API'), eq(messages.provider, provider)));
  }

  async getMessageDedupKeysByProvider(provider: string): Promise<Set<string>> {
    const rows = await db.select({
      number: messages.number,
      cllr: messages.cllr,
      content: messages.content,
      time: messages.time,
    }).from(messages)
      .where(and(eq(messages.type, 'API'), eq(messages.provider, provider)));
    const set = new Set<string>();
    for (const m of rows) {
      const timeMs = m.time ? new Date(m.time).getTime() : 0;
      set.add(`${m.number}|${m.cllr}|${(m.content || '').substring(0, 100)}|${timeMs}`);
    }
    return set;
  }

  async getBulkNumberRegistrationInfo(numbers: string[]): Promise<Map<string, any>> {
    const result = new Map<string, any>();
    if (numbers.length === 0) return result;

    // Load all sms_numbers once
    const allSmsNumbers = await db.select({
      number: smsNumbers.number,
      rangeId: smsNumbers.rangeId,
      userId: smsNumbers.userId,
      clientId: smsNumbers.clientId,
      payout: smsNumbers.payout,
      clientPayout: smsNumbers.clientPayout,
      isTest: smsNumbers.isTest,
    }).from(smsNumbers);

    // Load all phone numbers for client matching
    const allPhones = await db.select({
      number: phoneNumbers.number,
      clientId: phoneNumbers.clientId,
      payout: phoneNumbers.payout,
    }).from(phoneNumbers).where(isNotNull(phoneNumbers.clientId));

    // Load range names in bulk
    const rangeIds = [...new Set(allSmsNumbers.filter(r => r.rangeId).map(r => r.rangeId!))];
    const rangeMap = new Map<string, string>();
    if (rangeIds.length > 0) {
      const rangeRows = await db.select({ id: smsRanges.id, name: smsRanges.name })
        .from(smsRanges)
        .where(inArray(smsRanges.id, rangeIds));
      for (const r of rangeRows) rangeMap.set(r.id, r.name);
    }

    // Load agent + client names
    const userIds = [...new Set(allSmsNumbers.filter(r => r.userId).map(r => r.userId!))];
    const clientIds = [...new Set([
      ...allSmsNumbers.filter(r => r.clientId).map(r => r.clientId!),
      ...allPhones.filter(p => p.clientId).map(p => p.clientId!),
    ])];
    const userNameMap = new Map<string, string>();
    const clientNameMap = new Map<string, string>();
    if (userIds.length > 0) {
      const userRows = await db.select({ id: users.id, username: users.username })
        .from(users).where(inArray(users.id, userIds));
      for (const u of userRows) userNameMap.set(u.id, u.username);
    }
    if (clientIds.length > 0) {
      const clientRows = await db.select({ id: clients.id, name: clients.name })
        .from(clients).where(inArray(clients.id, clientIds));
      for (const c of clientRows) clientNameMap.set(c.id, c.name);
    }

    for (const numStr of numbers) {
      if (!numStr || numStr === 'unknown') continue;
      const cleanNum = numStr.replace(/[^0-9+]/g, '');
      if (!cleanNum) continue;

      const matched = allSmsNumbers.find(row => {
        const dbClean = row.number.replace(/[^0-9+]/g, '');
        return dbClean.length > 0 && (dbClean === cleanNum || dbClean.endsWith(cleanNum) || cleanNum.endsWith(dbClean));
      });

      if (!matched) {
        result.set(numStr, null);
        continue;
      }

      let clientId = matched.clientId;
      let clientPayout = matched.clientPayout;
      if (!clientId) {
        const matchedPhone = allPhones.find(row => {
          const dbClean = row.number.replace(/[^0-9+]/g, '');
          return dbClean.length > 0 && (dbClean === cleanNum || dbClean.endsWith(cleanNum) || cleanNum.endsWith(dbClean));
        });
        if (matchedPhone) { clientId = matchedPhone.clientId; clientPayout = matchedPhone.payout; }
      }

      result.set(numStr, {
        rangeId: matched.rangeId || null,
        rangeName: matched.rangeId ? (rangeMap.get(matched.rangeId) || null) : null,
        userId: matched.userId || null,
        clientId: clientId || null,
        payout: matched.payout || null,
        clientPayout: clientPayout || null,
        isTest: matched.isTest || false,
        agentName: matched.userId ? (userNameMap.get(matched.userId) || null) : null,
        clientName: clientId ? (clientNameMap.get(clientId) || null) : null,
      });
    }
    return result;
  }

  async isNumberRegistered(number: string): Promise<boolean> {
    const info = await this.getNumberRegistrationInfo(number);
    return info !== null;
  }

  async getNumberRegistrationInfo(number: string): Promise<{
    rangeName: string | null;
    rangeId: string | null;
    userId: string | null;
    clientId: string | null;
    payout: string | null;
    clientPayout: string | null;
    isTest: boolean;
    agentName: string | null;
    clientName: string | null;
  } | null> {
    if (!number || number === 'unknown') return null;
    const cleanNumber = number.replace(/[^0-9+]/g, '');
    if (cleanNumber.length === 0) return null;
    const results = await db.select({
      number: smsNumbers.number,
      rangeId: smsNumbers.rangeId,
      userId: smsNumbers.userId,
      clientId: smsNumbers.clientId,
      payout: smsNumbers.payout,
      clientPayout: smsNumbers.clientPayout,
      isTest: smsNumbers.isTest,
    }).from(smsNumbers);
    const matched = results.find(row => {
      const dbClean = row.number.replace(/[^0-9+]/g, '');
      if (dbClean.length === 0) return false;
      return dbClean === cleanNumber || dbClean.endsWith(cleanNumber) || cleanNumber.endsWith(dbClean);
    });
    if (!matched) return null;
    let rangeName: string | null = null;
    if (matched.rangeId) {
      const rangeResult = await db.select({ name: smsRanges.name }).from(smsRanges).where(eq(smsRanges.id, matched.rangeId)).limit(1);
      if (rangeResult.length > 0) {
        rangeName = rangeResult[0].name;
      }
    }

    let resolvedClientId = matched.clientId || null;
    let clientPayout = matched.clientPayout || null;
    if (!resolvedClientId) {
      const allPhones = await db.select({
        number: phoneNumbers.number,
        clientId: phoneNumbers.clientId,
        payout: phoneNumbers.payout,
      }).from(phoneNumbers).where(isNotNull(phoneNumbers.clientId));
      const matchedPhone = allPhones.find(row => {
        const dbClean = row.number.replace(/[^0-9+]/g, '');
        if (dbClean.length === 0) return false;
        return dbClean === cleanNumber || dbClean.endsWith(cleanNumber) || cleanNumber.endsWith(dbClean);
      });
      if (matchedPhone) {
        resolvedClientId = matchedPhone.clientId;
        clientPayout = matchedPhone.payout || clientPayout;
      }
    }

    let agentName: string | null = null;
    if (matched.userId) {
      const agentUser = await db.select({ firstName: users.firstName, secondName: users.secondName, username: users.username, role: users.role })
        .from(users).where(eq(users.id, matched.userId)).limit(1);
      if (agentUser.length > 0) {
        const u = agentUser[0];
        if (u.role === 'admin') {
          agentName = 'admin';
        } else if (u.role === 'tester' || u.role === 'sub_admin') {
          agentName = u.username || 'System Account';
        } else {
          agentName = `${u.firstName || u.username || ''} ${u.secondName || ''}`.trim();
        }
      }
    }

    let clientName: string | null = null;
    if (resolvedClientId) {
      const clientResult = await db.select({ name: clients.name, username: clients.username })
        .from(clients).where(eq(clients.id, resolvedClientId)).limit(1);
      if (clientResult.length > 0) {
        clientName = clientResult[0].name || clientResult[0].username || null;
      }
    }

    return {
      rangeName,
      rangeId: matched.rangeId,
      userId: matched.userId,
      clientId: resolvedClientId,
      payout: matched.payout,
      clientPayout,
      isTest: matched.isTest || false,
      agentName,
      clientName,
    };
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    // Check if the number belongs to the test panel (smsTestNumbers)
    let isTestPanel = false;
    try {
      const testNumbers = await this.getSmsTestNumbers();
      const cleanNum = (message.number || "").replace(/[^0-9+]/g, '');
      if (cleanNum) {
        for (const tn of testNumbers) {
          const nums = tn.numbers.split(",").map((n: string) => n.trim().replace(/[^0-9+]/g, '')).filter(Boolean);
          if (nums.some(num => num === cleanNum || num.endsWith(cleanNum) || cleanNum.endsWith(num))) {
            isTestPanel = true;
            break;
          }
        }
      }
    } catch (e) {
      console.error("[storage] Error checking test panel numbers:", e);
    }

    const [result] = await db.insert(messages)
      .values({ ...message, isTestPanel: (message as any).isTestPanel || isTestPanel })
      .returning();
    return result;
  }

  private async getMessagesForUser(userId?: string): Promise<Message[]> {
    const allMessages = await this.getMessages();
    if (!userId) return allMessages;
    const historyEntries = await this.getNumberAssignmentsByUser(userId);
    if (historyEntries.length === 0) return [];
    const latestByNumber = new Map<string, { clean: string; assignedAt: Date | null; removedAt: Date | null }>();
    for (const h of historyEntries) {
      const clean = h.number.replace(/[^0-9+]/g, '');
      const existing = latestByNumber.get(clean);
      const hTime = h.assignedAt ? new Date(h.assignedAt).getTime() : 0;
      if (!existing || (existing.assignedAt && hTime > existing.assignedAt.getTime()) || !existing.assignedAt) {
        latestByNumber.set(clean, {
          clean,
          assignedAt: h.assignedAt ? new Date(h.assignedAt) : null,
          removedAt: h.removedAt ? new Date(h.removedAt) : null,
        });
      }
    }
    const numberMap = Array.from(latestByNumber.values());
    return allMessages.filter(msg => {
      if (!msg.number) return false;
      const cleanNum = msg.number.replace(/[^0-9+]/g, '');
      const msgTime = msg.time ? new Date(msg.time) : null;
      for (const entry of numberMap) {
        const matched = entry.clean === cleanNum || entry.clean.endsWith(cleanNum) || cleanNum.endsWith(entry.clean);
        if (matched) {
          if (entry.assignedAt && msgTime && msgTime < entry.assignedAt) return false;
          if (entry.removedAt && msgTime && msgTime > entry.removedAt) return false;
          return true;
        }
      }
      return false;
    });
  }

  async getMessageStats(userId?: string): Promise<{ today: number; yesterday: number; week: number; month: number; year: number }> {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

    const allMessages = await this.getMessagesForUser(userId);

    const today = allMessages.filter(m => m.time && new Date(m.time) >= todayStart).length;

    const yesterday = allMessages.filter(m => {
      if (!m.time) return false;
      const t = new Date(m.time);
      return t >= yesterdayStart && t < todayStart;
    }).length;

    const week = allMessages.filter(m => {
      if (!m.time) return false;
      const t = new Date(m.time);
      return t >= weekStart;
    }).length;

    const month = allMessages.filter(m => {
      if (!m.time) return false;
      const t = new Date(m.time);
      return t >= monthStart;
    }).length;

    const year = allMessages.filter(m => {
      if (!m.time) return false;
      const t = new Date(m.time);
      return t >= yearStart;
    }).length;

    return { today, yesterday, week, month, year };
  }

  private async getMessagesForAgent(agentId: string): Promise<Message[]> {
    const allMessages = await this.getMessages();
    const historyEntries = await this.getNumberAssignmentsForAgentAndClients(agentId);
    if (historyEntries.length === 0) return [];
    const latestByNumber = new Map<string, { clean: string; assignedAt: Date | null; removedAt: Date | null }>();
    for (const h of historyEntries) {
      const clean = h.number.replace(/[^0-9+]/g, '');
      const existing = latestByNumber.get(clean);
      const hTime = h.assignedAt ? new Date(h.assignedAt).getTime() : 0;
      if (!existing || (existing.assignedAt && hTime > existing.assignedAt.getTime()) || !existing.assignedAt) {
        latestByNumber.set(clean, {
          clean,
          assignedAt: h.assignedAt ? new Date(h.assignedAt) : null,
          removedAt: h.removedAt ? new Date(h.removedAt) : null,
        });
      }
    }
    const numberMap = Array.from(latestByNumber.values());
    return allMessages.filter(msg => {
      if (!msg.number) return false;
      const cleanNum = msg.number.replace(/[^0-9+]/g, '');
      const msgTime = msg.time ? new Date(msg.time) : null;
      for (const entry of numberMap) {
        const matched = entry.clean === cleanNum || entry.clean.endsWith(cleanNum) || cleanNum.endsWith(entry.clean);
        if (matched) {
          if (entry.assignedAt && msgTime && msgTime < entry.assignedAt) return false;
          if (entry.removedAt && msgTime && msgTime > entry.removedAt) return false;
          return true;
        }
      }
      return false;
    });
  }

  async getMessageStatsForAgent(agentId: string): Promise<{ today: number; yesterday: number; week: number; month: number; year: number }> {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

    const allMessages = await this.getMessagesForAgent(agentId);

    const today = allMessages.filter(m => m.time && new Date(m.time) >= todayStart).length;
    const yesterday = allMessages.filter(m => {
      if (!m.time) return false;
      const t = new Date(m.time);
      return t >= yesterdayStart && t < todayStart;
    }).length;
    const week = allMessages.filter(m => m.time && new Date(m.time) >= weekStart).length;
    const month = allMessages.filter(m => m.time && new Date(m.time) >= monthStart).length;
    const year = allMessages.filter(m => m.time && new Date(m.time) >= yearStart).length;

    return { today, yesterday, week, month, year };
  }

  async getChartDataForAgent(agentId: string): Promise<{ day: string; count: number }[]> {
    const now = new Date();
    const result: { day: string; count: number }[] = [];
    const allMessages = await this.getMessagesForAgent(agentId);

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setUTCDate(date.getUTCDate() - i);
      const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
      const count = allMessages.filter(m =>
        m.time && new Date(m.time) >= dayStart && new Date(m.time) < dayEnd
      ).length;
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      result.push({ day: dayNames[date.getUTCDay()], count });
    }
    return result;
  }

  async getChartData(userId?: string): Promise<{ day: string; count: number }[]> {
    const now = new Date();
    const result: { day: string; count: number }[] = [];
    const allMessages = await this.getMessagesForUser(userId);

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setUTCDate(date.getUTCDate() - i);
      const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
      
      const count = allMessages.filter(m => 
        m.time && new Date(m.time) >= dayStart && new Date(m.time) < dayEnd
      ).length;
      
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      result.push({ day: dayNames[date.getUTCDay()], count });
    }
    return result;
  }

  private _dashCache: { data: any; expiry: number } | null = null;
  async getDashboardStats(): Promise<{ newAccounts: number; newRanges: number; estimatedProfit: number }> {
    if (this._dashCache && Date.now() < this._dashCache.expiry) {
      return this._dashCache.data;
    }

    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [accountsResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(ne(users.role, 'sub_admin'), gte(users.createdAt, weekStart)));
    
    const [rangesResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(smsRanges);
    
    // Profit calculation using messageOwnership is much safer and faster
    const [profitResult] = await db.select({
      total: sql<string>`COALESCE(SUM(CASE WHEN ${messageOwnership.payout} ~ '^[0-9]+(\.[0-9]+)?$' THEN CAST(${messageOwnership.payout} AS DECIMAL(12,4)) ELSE 0 END), 0)`,
    })
    .from(messageOwnership)
    .where(ne(messageOwnership.ownerRole, 'TEST'));

    const result = {
      newAccounts: accountsResult?.count ?? 0,
      newRanges: rangesResult?.count ?? 0,
      estimatedProfit: Math.round(parseFloat(profitResult?.total || '0') * 100) / 100
    };

    this._dashCache = { data: result, expiry: Date.now() + 30_000 };
    return result;
  }

  // In-memory cache for admin dashboard stats (30-second TTL)
  private _adminDashCache: { data: any; expiry: number } | null = null;

  async getAdminDashboardStats(): Promise<{ smsToday: number; yesterdaySms: number; smsThisWeek: number; paymentThisMonth: number; weeklyReports: { weekLabel: string; smsCount: number; payment: number }[] }> {
    // Return cached result if still fresh (30 seconds)
    if (this._adminDashCache && Date.now() < this._adminDashCache.expiry) {
      return this._adminDashCache.data;
    }

    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);

    const day = now.getUTCDay();
    const diffToFriday = day >= 5 ? day - 5 : day + 2;
    const currentWeekFriday = new Date(todayStart);
    currentWeekFriday.setUTCDate(currentWeekFriday.getUTCDate() - diffToFriday);

    // Use SQL aggregation instead of loading all data into memory
    const [todayResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(and(
        ne(messageOwnership.ownerRole, 'TEST'),
        gte(messages.time, todayStart)
      ));
    const smsToday = todayResult?.count ?? 0;

    const [yesterdayResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(and(
        ne(messageOwnership.ownerRole, 'TEST'),
        gte(messages.time, yesterdayStart),
        sql`${messages.time} < ${todayStart}`
      ));
    const yesterdaySms = yesterdayResult?.count ?? 0;

    const [weekResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(and(
        ne(messageOwnership.ownerRole, 'TEST'),
        gte(messages.time, currentWeekFriday)
      ));
    const smsThisWeek = weekResult?.count ?? 0;

    const [monthPaymentResult] = await db.select({
      total: sql<string>`COALESCE(SUM(CASE WHEN ${messageOwnership.payout} ~ '^[0-9]+(\.[0-9]+)?$' THEN CAST(${messageOwnership.payout} AS DECIMAL(12,4)) ELSE 0 END), 0)`,
    })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(and(
        ne(messageOwnership.ownerRole, 'TEST'),
        gte(messages.time, monthStart)
      ));
    const paymentThisMonth = Math.round(parseFloat(monthPaymentResult?.total || '0') * 100) / 100;

    // Weekly reports using SQL
    const weeklyReports: { weekLabel: string; smsCount: number; payment: number }[] = [];
    for (let w = 0; w < 4; w++) {
      const wFriday = new Date(currentWeekFriday);
      wFriday.setDate(wFriday.getDate() - (w * 7));
      const wThursday = new Date(wFriday);
      wThursday.setDate(wThursday.getDate() + 7);

      const [weekReport] = await db.select({
        count: sql<number>`count(*)::int`,
        total: sql<string>`COALESCE(SUM(CASE WHEN ${messageOwnership.payout} ~ '^[0-9]+(\.[0-9]+)?$' THEN CAST(${messageOwnership.payout} AS DECIMAL(12,4)) ELSE 0 END), 0)`,
      })
        .from(messageOwnership)
        .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
        .where(and(
          ne(messageOwnership.ownerRole, 'TEST'),
          gte(messages.time, wFriday),
          sql`${messages.time} < ${wThursday}`
        ));

      const fridayStr = `${wFriday.getDate()}/${wFriday.getMonth() + 1}`;
      const thurEnd = new Date(wThursday);
      thurEnd.setDate(thurEnd.getDate() - 1);
      const thurStr = `${thurEnd.getDate()}/${thurEnd.getMonth() + 1}`;

      weeklyReports.push({
        weekLabel: `${fridayStr} - ${thurStr}`,
        smsCount: weekReport?.count ?? 0,
        payment: Math.round(parseFloat(weekReport?.total || '0') * 100) / 100,
      });
    }

    const result = { smsToday, yesterdaySms, smsThisWeek, paymentThisMonth, weeklyReports };

    // Cache the result for 30 seconds
    this._adminDashCache = { data: result, expiry: Date.now() + 30_000 };
    return result;
  }

  async getNumberRequests(userId?: string): Promise<NumberRequest[]> {
    if (userId) {
      return db.select().from(numberRequests).where(eq(numberRequests.userId, userId));
    }
    return db.select().from(numberRequests);
  }

  async getAllNumberRequests(): Promise<NumberRequest[]> {
    return db.select().from(numberRequests);
  }

  async createNumberRequest(request: InsertNumberRequest): Promise<NumberRequest> {
    const result = await db.insert(numberRequests).values(request).returning();
    return result[0];
  }

  async updateNumberRequestStatus(id: string, status: string): Promise<NumberRequest> {
    const result = await db.update(numberRequests).set({ status }).where(eq(numberRequests.id, id)).returning();
    return result[0];
  }

  async getTestRequests(userId?: string): Promise<TestRequest[]> {
    if (userId) {
      return db.select().from(testRequests).where(eq(testRequests.userId, userId));
    }
    return db.select().from(testRequests);
  }

  async createTestRequest(request: InsertTestRequest): Promise<TestRequest> {
    const result = await db.insert(testRequests).values(request).returning();
    return result[0];
  }

  async getActivationCodes(search?: string): Promise<ActivationCode[]> {
    if (search) {
      return db.select().from(activationCodes).where(
        or(
          ilike(activationCodes.code, `%${search}%`),
          ilike(activationCodes.name, `%${search}%`)
        )
      );
    }
    return db.select().from(activationCodes);
  }

  async getActivationCodeByCode(code: string): Promise<ActivationCode | undefined> {
    const result = await db.select().from(activationCodes).where(eq(activationCodes.code, code));
    return result[0];
  }

  async createActivationCode(data: InsertActivationCode): Promise<ActivationCode> {
    const code = generateActivationCode();
    const result = await db.insert(activationCodes).values({ ...data, code }).returning();
    return result[0];
  }

  async markActivationCodeUsed(code: string): Promise<void> {
    await db.update(activationCodes).set({ isUsed: true }).where(eq(activationCodes.code, code));
  }

  async getApiKeys(userId?: string): Promise<ApiKey[]> {
    if (userId) {
      return db.select().from(apiKeys).where(eq(apiKeys.userId, userId));
    }
    return db.select().from(apiKeys);
  }

  async createApiKey(userId: string, name: string): Promise<ApiKey> {
    const key = `sk_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
    const [result] = await db.insert(apiKeys).values({
      userId,
      name,
      key,
      isActive: true,
    }).returning();
    return result;
  }

  async revokeApiKey(id: string): Promise<void> {
    await db.update(apiKeys).set({ isActive: false }).where(eq(apiKeys.id, id));
  }

  async getSmsRanges(): Promise<SmsRange[]> {
    return db.select().from(smsRanges);
  }

  async getSmsRange(id: string): Promise<SmsRange | undefined> {
    const results = await db.select().from(smsRanges).where(eq(smsRanges.id, id)).limit(1);
    return results[0];
  }

  async getSmsRangesByCountry(countryId: string): Promise<SmsRange[]> {
    return db.select().from(smsRanges).where(eq(smsRanges.countryId, countryId));
  }

  async createSmsRange(range: InsertSmsRange): Promise<SmsRange> {
    const [result] = await db.insert(smsRanges).values(range).returning();
    return result;
  }

  async updateSmsRange(id: string, data: Partial<InsertSmsRange>): Promise<SmsRange> {
    const [result] = await db.update(smsRanges).set(data).where(eq(smsRanges.id, id)).returning();
    if (data.agentPayout !== undefined) {
      await db.update(smsNumbers)
        .set({ agentPayout: data.agentPayout })
        .where(and(eq(smsNumbers.rangeId, id), isNull(smsNumbers.deletedAt)));
    }
    return result;
  }

  async updateSmsRangeCounts(id: string, availableCount: number, unavailableCount: number): Promise<SmsRange> {
    const [result] = await db.update(smsRanges).set({ availableCount, unavailableCount }).where(eq(smsRanges.id, id)).returning();
    return result;
  }

  async unassignSmsNumbersByRange(rangeId: string): Promise<number> {
    const assigned = await db.select().from(smsNumbers).where(
      and(eq(smsNumbers.rangeId, rangeId), isNotNull(smsNumbers.userId), isNull(smsNumbers.deletedAt))
    );
    if (assigned.length === 0) return 0;
    for (const n of assigned) {
      if (n.userId) {
        await this.markNumberAssignmentRemoved(n.userId, n.number);
        if (n.clientId) {
          await this.markNumberAssignmentRemoved(n.clientId, n.number);
        }
      }
    }
    const ids = assigned.map(n => n.id);
    await db.update(smsNumbers).set({ userId: null, clientId: null }).where(inArray(smsNumbers.id, ids));
    return assigned.length;
  }

  async deleteSmsRange(id: string): Promise<void> {
    const rangeNums = await db.select().from(smsNumbers).where(eq(smsNumbers.rangeId, id));
    for (const n of rangeNums) {
      if (n.userId) {
        await this.markNumberAssignmentRemoved(n.userId, n.number);
      }
    }
    await db.delete(smsNumbers).where(eq(smsNumbers.rangeId, id));
    await db.delete(agentNumberRequests).where(eq(agentNumberRequests.rangeId, id));
    await db.delete(smsRanges).where(eq(smsRanges.id, id));
  }

  async getAgentNumberRequests(): Promise<AgentNumberRequest[]> {
    return db.select().from(agentNumberRequests);
  }

  async getAgentNumberRequestsByUser(userId: string): Promise<AgentNumberRequest[]> {
    return db.select().from(agentNumberRequests).where(eq(agentNumberRequests.userId, userId));
  }

  async createAgentNumberRequest(request: InsertAgentNumberRequest): Promise<AgentNumberRequest> {
    const [result] = await db.insert(agentNumberRequests).values(request).returning();
    return result;
  }

  async updateAgentNumberRequestStatus(id: string, status: string, approvedBy?: string): Promise<AgentNumberRequest> {
    const updateData: Record<string, unknown> = { status };
    if (approvedBy) updateData.approvedBy = approvedBy;
    const [result] = await db.update(agentNumberRequests).set(updateData).where(eq(agentNumberRequests.id, id)).returning();
    return result;
  }

  async getClients(): Promise<Client[]> {
    return db.select().from(clients);
  }

  async getClientsByAgent(agentId: string): Promise<Client[]> {
    return db.select().from(clients).where(eq(clients.agentId, agentId));
  }

  async getClient(id: string): Promise<Client | undefined> {
    const result = await db.select().from(clients).where(eq(clients.id, id));
    return result[0];
  }

  async getClientByEmail(email: string): Promise<Client | undefined> {
    const result = await db.select().from(clients).where(sql`LOWER(${clients.email}) = LOWER(${email})`);
    return result[0];
  }

  async getClientByUsername(username: string): Promise<Client | undefined> {
    const result = await db.select().from(clients).where(sql`LOWER(${clients.username}) = LOWER(${username})`);
    return result[0];
  }

  async createClient(client: InsertClient): Promise<Client> {
    const hashedPassword = await bcrypt.hash(client.password, 10);
    const [result] = await db.insert(clients).values({ ...client, password: hashedPassword }).returning();
    return result;
  }

  async updateClient(id: string, data: Partial<InsertClient>): Promise<Client> {
    const updateData: Record<string, unknown> = { ...data };
    if (data.password) {
      updateData.password = await bcrypt.hash(data.password, 10);
    }
    const [result] = await db.update(clients).set(updateData).where(eq(clients.id, id)).returning();
    return result;
  }

  async updateClientStatus(id: string, status: string): Promise<Client> {
    const [result] = await db.update(clients).set({ status }).where(eq(clients.id, id)).returning();
    return result;
  }

  async deleteClient(id: string): Promise<void> {
    await db.delete(clients).where(eq(clients.id, id));
  }

  async getSupportConversations(): Promise<SupportConversation[]> {
    return db.select().from(supportConversations).orderBy(supportConversations.lastMessageAt);
  }

  async getSupportConversationsByUser(userId: string): Promise<SupportConversation[]> {
    return db.select().from(supportConversations).where(eq(supportConversations.userId, userId)).orderBy(supportConversations.lastMessageAt);
  }

  async getSupportConversation(id: string): Promise<SupportConversation | undefined> {
    const result = await db.select().from(supportConversations).where(eq(supportConversations.id, id));
    return result[0];
  }

  async createSupportConversation(conversation: InsertSupportConversation): Promise<SupportConversation> {
    const [result] = await db.insert(supportConversations).values(conversation).returning();
    return result;
  }

  async updateSupportConversationStatus(id: string, status: string): Promise<SupportConversation> {
    const [result] = await db.update(supportConversations).set({ status }).where(eq(supportConversations.id, id)).returning();
    return result;
  }

  async updateSupportConversationMute(id: string, isMuted: boolean, mutedUntil: Date | null): Promise<SupportConversation> {
    const [result] = await db.update(supportConversations).set({ isMuted, mutedUntil }).where(eq(supportConversations.id, id)).returning();
    return result;
  }

  async updateSupportConversationBlock(id: string, isBlocked: boolean): Promise<SupportConversation> {
    const [result] = await db.update(supportConversations).set({ isBlocked }).where(eq(supportConversations.id, id)).returning();
    return result;
  }

  async getSupportMessages(conversationId: string): Promise<SupportMessage[]> {
    return db.select().from(supportMessages).where(eq(supportMessages.conversationId, conversationId)).orderBy(supportMessages.createdAt);
  }

  async createSupportMessage(message: InsertSupportMessage): Promise<SupportMessage> {
    const [result] = await db.insert(supportMessages).values(message).returning();
    await db.update(supportConversations).set({ lastMessageAt: new Date() }).where(eq(supportConversations.id, message.conversationId));
    return result;
  }

  async getSupportMessageById(id: string): Promise<SupportMessage | null> {
    const [result] = await db.select().from(supportMessages).where(eq(supportMessages.id, id));
    return result || null;
  }

  async deleteSupportMessage(id: string): Promise<void> {
    await db.delete(supportMessages).where(eq(supportMessages.id, id));
  }

  async getApiConnections(): Promise<ApiConnection[]> {
    return db.select().from(apiConnections).orderBy(apiConnections.createdAt);
  }

  async getApiConnection(id: string): Promise<ApiConnection | undefined> {
    const [result] = await db.select().from(apiConnections).where(eq(apiConnections.id, id));
    return result;
  }

  async createApiConnection(connection: InsertApiConnection): Promise<ApiConnection> {
    const [result] = await db.insert(apiConnections).values(connection).returning();
    return result;
  }

  async updateApiConnection(id: string, data: { name: string; apiToken: string; apiUrl: string; isActive?: boolean; autoFetch?: boolean; fetchIntervalSeconds?: number }): Promise<ApiConnection> {
    const [result] = await db.update(apiConnections)
      .set({
        name: data.name,
        apiToken: data.apiToken,
        apiUrl: data.apiUrl,
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.autoFetch !== undefined && { autoFetch: data.autoFetch }),
        ...(data.fetchIntervalSeconds !== undefined && { fetchIntervalSeconds: data.fetchIntervalSeconds }),
      })
      .where(eq(apiConnections.id, id))
      .returning();
    return result;
  }

  async updateApiConnectionStatus(id: string, status: string, lastError?: string): Promise<ApiConnection> {
    const [result] = await db.update(apiConnections)
      .set({ status, lastError: lastError || null, lastCheckedAt: new Date() })
      .where(eq(apiConnections.id, id))
      .returning();
    return result;
  }

  async updateApiConnectionActive(id: string, isActive: boolean): Promise<ApiConnection> {
    const [result] = await db.update(apiConnections)
      .set({ isActive, autoFetch: isActive })
      .where(eq(apiConnections.id, id))
      .returning();
    return result;
  }

  async updateApiConnectionAutoFetch(id: string, autoFetch: boolean, fetchIntervalSeconds?: number): Promise<ApiConnection> {
    const updates: Record<string, unknown> = { autoFetch };
    if (fetchIntervalSeconds !== undefined) updates.fetchIntervalSeconds = fetchIntervalSeconds;
    const [result] = await db.update(apiConnections)
      .set(updates)
      .where(eq(apiConnections.id, id))
      .returning();
    return result;
  }

  async updateApiConnectionFetchInfo(id: string, lastFetchedRecordDate: string, addedCount: number, totalFromApi?: number): Promise<ApiConnection> {
    const conn = await this.getApiConnection(id);
    const updateData: Record<string, unknown> = {
      lastFetchedAt: new Date(),
      lastFetchedRecordDate,
      totalFetched: (conn?.totalFetched || 0) + addedCount,
    };
    const [result] = await db.update(apiConnections)
      .set(updateData)
      .where(eq(apiConnections.id, id))
      .returning();
    return result;
  }

  async getActiveAutoFetchConnections(): Promise<ApiConnection[]> {
    return db.select().from(apiConnections)
      .where(sql`${apiConnections.isActive} = true AND ${apiConnections.autoFetch} = true`);
  }

  async deleteApiConnection(id: string): Promise<void> {
    await db.delete(apiConnections).where(eq(apiConnections.id, id));
  }

  // News methods
  async getNews(): Promise<News[]> {
    return db.select().from(news).orderBy(sql`${news.createdAt} DESC`);
  }

  async getNewsByType(type: string): Promise<News[]> {
    return db.select().from(news)
      .where(and(eq(news.type, type), eq(news.isActive, true)))
      .orderBy(sql`${news.createdAt} DESC`);
  }

  async getNewsItem(id: string): Promise<News | undefined> {
    const result = await db.select().from(news).where(eq(news.id, id));
    return result[0];
  }

  async createNews(newsItem: InsertNews): Promise<News> {
    const result = await db.insert(news).values(newsItem).returning();
    return result[0];
  }

  async updateNews(id: string, newsItem: Partial<InsertNews>): Promise<News> {
    const [result] = await db.update(news)
      .set(newsItem)
      .where(eq(news.id, id))
      .returning();
    return result;
  }

  async toggleNewsActive(id: string, isActive: boolean): Promise<News> {
    const [result] = await db.update(news)
      .set({ isActive })
      .where(eq(news.id, id))
      .returning();
    return result;
  }

  async deleteNews(id: string): Promise<void> {
    await db.delete(news).where(eq(news.id, id));
  }

  // Announcements methods
  async getActiveAnnouncements(): Promise<Announcement[]> {
    return db.select().from(announcements).where(eq(announcements.isActive, true)).orderBy(sql`${announcements.createdAt} DESC`);
  }

  async getAllAnnouncements(): Promise<Announcement[]> {
    return db.select().from(announcements).orderBy(sql`${announcements.createdAt} DESC`);
  }

  async createAnnouncement(a: InsertAnnouncement): Promise<Announcement> {
    const [result] = await db.insert(announcements).values(a).returning();
    return result;
  }

  async updateAnnouncement(id: string, a: Partial<InsertAnnouncement>): Promise<Announcement> {
    const [result] = await db.update(announcements).set(a).where(eq(announcements.id, id)).returning();
    return result;
  }

  async deleteAnnouncement(id: string): Promise<void> {
    await db.delete(announcements).where(eq(announcements.id, id));
  }

  // Telegram Bot Config methods
  async getTelegramBotConfig(): Promise<TelegramBotConfig | undefined> {
    const result = await db.select().from(telegramBotConfig).limit(1);
    return result[0];
  }

  async saveTelegramBotConfig(config: InsertTelegramBotConfig): Promise<TelegramBotConfig> {
    const existing = await this.getTelegramBotConfig();
    if (existing) {
      return this.updateTelegramBotConfig(existing.id, config);
    }
    const [result] = await db.insert(telegramBotConfig).values(config).returning();
    return result;
  }

  async updateTelegramBotConfig(id: string, config: Partial<InsertTelegramBotConfig>): Promise<TelegramBotConfig> {
    const [result] = await db.update(telegramBotConfig)
      .set({ ...config, updatedAt: new Date() })
      .where(eq(telegramBotConfig.id, id))
      .returning();
    return result;
  }

  // Payment Methods
  async getPaymentMethods(): Promise<PaymentMethod[]> {
    return db.select().from(paymentMethods).orderBy(paymentMethods.sortOrder);
  }

  async getActivePaymentMethods(): Promise<PaymentMethod[]> {
    return db.select().from(paymentMethods).where(eq(paymentMethods.isActive, true)).orderBy(paymentMethods.sortOrder);
  }

  async getPaymentMethod(id: string): Promise<PaymentMethod | undefined> {
    const [result] = await db.select().from(paymentMethods).where(eq(paymentMethods.id, id));
    return result;
  }

  async createPaymentMethod(method: InsertPaymentMethod): Promise<PaymentMethod> {
    const [result] = await db.insert(paymentMethods).values(method).returning();
    return result;
  }

  async updatePaymentMethod(id: string, method: Partial<InsertPaymentMethod>): Promise<PaymentMethod> {
    const [result] = await db.update(paymentMethods)
      .set(method)
      .where(eq(paymentMethods.id, id))
      .returning();
    return result;
  }

  async togglePaymentMethodActive(id: string, isActive: boolean): Promise<PaymentMethod> {
    const [result] = await db.update(paymentMethods)
      .set({ isActive })
      .where(eq(paymentMethods.id, id))
      .returning();
    return result;
  }

  async deletePaymentMethod(id: string): Promise<void> {
    await db.delete(paymentMethods).where(eq(paymentMethods.id, id));
  }

  // Credit Requests
  async getCreditRequests(): Promise<CreditRequest[]> {
    return db.select().from(creditRequests).orderBy(sql`${creditRequests.createdAt} DESC`);
  }

  async getCreditRequestsByUser(userId: string): Promise<CreditRequest[]> {
    return db.select().from(creditRequests)
      .where(eq(creditRequests.userId, userId))
      .orderBy(sql`${creditRequests.createdAt} DESC`);
  }

  async getCreditRequest(id: string): Promise<CreditRequest | undefined> {
    const [result] = await db.select().from(creditRequests).where(eq(creditRequests.id, id));
    return result;
  }

  async createCreditRequest(request: InsertCreditRequest): Promise<CreditRequest> {
    const [result] = await db.insert(creditRequests).values(request).returning();
    return result;
  }

  async updateCreditRequestStatus(id: string, status: string): Promise<CreditRequest> {
    const [result] = await db.update(creditRequests)
      .set({ status, processedAt: status !== 'pending' ? new Date() : null })
      .where(eq(creditRequests.id, id))
      .returning();
    return result;
  }

  async getUserByUniqueCode(uniqueCode: string): Promise<User | undefined> {
    const [result] = await db.select().from(users).where(eq(users.uniqueCode, uniqueCode));
    return result;
  }

  async regenerateUniqueCodeIfExpired(userId: string): Promise<User | undefined> {
    const user = await this.getUser(userId);
    if (!user) return undefined;
    if (user.username?.toLowerCase() === "msgtest") return user;

    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const codeGeneratedAt = user.uniqueCodeGeneratedAt ? new Date(user.uniqueCodeGeneratedAt) : null;
    
    if (!user.uniqueCode || !codeGeneratedAt || codeGeneratedAt < oneWeekAgo) {
      const newCode = generateUniqueAgentCode();
      const [result] = await db.update(users)
        .set({ uniqueCode: newCode, uniqueCodeGeneratedAt: now })
        .where(eq(users.id, userId))
        .returning();
      return result;
    }
    
    return user;
  }

  async regenerateUniqueCode(userId: string): Promise<User | undefined> {
    const user = await this.getUser(userId);
    if (!user) return undefined;
    if (user.username?.toLowerCase() === "msgtest") return user;

    const newCode = generateUniqueAgentCode();
    const now = new Date();
    const [result] = await db.update(users)
      .set({ uniqueCode: newCode, uniqueCodeGeneratedAt: now })
      .where(eq(users.id, userId))
      .returning();
    return result;
  }

  async updateLastLogin(userId: string): Promise<void> {
    await db.update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, userId));
  }

  async getRecentlyActiveUsers(limit: number = 10): Promise<User[]> {
    return db.select().from(users)
      .where(sql`${users.role} != 'admin'`)
      .orderBy(sql`COALESCE(${users.lastLogin}, ${users.createdAt}) DESC NULLS LAST`)
      .limit(limit);
  }

  // SMS Numbers methods
  async getSmsNumbers(): Promise<SmsNumber[]> {
    return db.select().from(smsNumbers).where(isNull(smsNumbers.deletedAt)).orderBy(sql`${smsNumbers.createdAt} DESC`);
  }

  async getSmsNumber(id: string): Promise<SmsNumber | undefined> {
    const [result] = await db.select().from(smsNumbers).where(eq(smsNumbers.id, id));
    return result;
  }

  async getSmsNumbersByRange(rangeId: string): Promise<SmsNumber[]> {
    return db.select().from(smsNumbers).where(and(eq(smsNumbers.rangeId, rangeId), isNull(smsNumbers.deletedAt)));
  }

  async getSmsNumbersByUser(userId: string): Promise<SmsNumber[]> {
    return db.select().from(smsNumbers).where(and(eq(smsNumbers.userId, userId), isNull(smsNumbers.deletedAt)));
  }

  async getAllSmsNumbersByUser(userId: string): Promise<SmsNumber[]> {
    return db.select().from(smsNumbers).where(eq(smsNumbers.userId, userId));
  }

  async createSmsNumber(smsNumber: InsertSmsNumber): Promise<SmsNumber> {
    const [result] = await db.insert(smsNumbers).values(smsNumber).returning();
    if (result.userId) {
      await this.recordNumberAssignment(result.userId, result.number, result.rangeId || undefined, result.payout || undefined, result.isTest || false);
    }
    if (result.clientId) {
      await this.recordNumberAssignment(result.clientId, result.number, result.rangeId || undefined, result.clientPayout || undefined, result.isTest || false);
    }
    return result;
  }

  async createSmsNumbers(nums: InsertSmsNumber[]): Promise<SmsNumber[]> {
    if (nums.length === 0) return [];
    const result = await db.insert(smsNumbers).values(nums).returning();
    for (const r of result) {
      if (r.userId) {
        await this.recordNumberAssignment(r.userId, r.number, r.rangeId || undefined, r.payout || undefined, r.isTest || false);
      }
      if (r.clientId) {
        await this.recordNumberAssignment(r.clientId, r.number, r.rangeId || undefined, r.clientPayout || undefined, r.isTest || false);
      }
    }
    return result;
  }

  async updateSmsNumber(id: string, data: Partial<InsertSmsNumber>): Promise<SmsNumber> {
    const [existing] = await db.select().from(smsNumbers).where(eq(smsNumbers.id, id));
    if (data.userId !== undefined && existing && existing.userId && existing.userId !== data.userId) {
      await this.markNumberAssignmentRemoved(existing.userId, existing.number);
      if (existing.clientId) {
        await this.markNumberAssignmentRemoved(existing.clientId, existing.number);
      }
      const phones = await db.select().from(phoneNumbers).where(isNotNull(phoneNumbers.clientId));
      for (const p of phones) {
        const pClean = p.number.replace(/[^0-9+]/g, '');
        const eClean = existing.number.replace(/[^0-9+]/g, '');
        if (pClean === eClean || pClean.endsWith(eClean) || eClean.endsWith(pClean)) {
          if (p.clientId) {
            await this.markNumberAssignmentRemoved(p.clientId, existing.number);
          }
          break;
        }
      }
    }
    const [result] = await db.update(smsNumbers).set(data).where(eq(smsNumbers.id, id)).returning();
    if (data.userId !== undefined && data.userId && result) {
      await this.recordNumberAssignment(data.userId, result.number, result.rangeId || undefined, result.payout || undefined, result.isTest || false);
    }
    if (data.clientId !== undefined && data.clientId && result) {
      await this.recordNumberAssignment(data.clientId, result.number, result.rangeId || undefined, result.clientPayout || undefined, result.isTest || false);
    }
    return result;
  }

  async markSmsNumbersAsTest(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db.update(smsNumbers)
      .set({ isTest: true })
      .where(inArray(smsNumbers.id, ids))
      .returning();
    return result.length;
  }

  async getSmsNumbersByIds(ids: string[]): Promise<SmsNumber[]> {
    if (ids.length === 0) return [];
    return db.select().from(smsNumbers).where(inArray(smsNumbers.id, ids));
  }

  async deleteSmsNumber(id: string): Promise<void> {
    const [num] = await db.select().from(smsNumbers).where(eq(smsNumbers.id, id));
    if (num) {
      if (num.userId) {
        await this.markNumberAssignmentRemoved(num.userId, num.number);
      }
      if (num.clientId) {
        await this.markNumberAssignmentRemoved(num.clientId, num.number);
      }
      await this.markClientAssignmentRemovedByNumber(num.number);
    }
    await db.update(smsNumbers).set({ deletedAt: new Date() }).where(eq(smsNumbers.id, id));
  }

  async hardDeleteSmsNumber(id: string): Promise<void> {
    const [num] = await db.select().from(smsNumbers).where(eq(smsNumbers.id, id));
    if (num) {
      if (num.userId) {
        await this.markNumberAssignmentRemoved(num.userId, num.number);
      }
      if (num.clientId) {
        await this.markNumberAssignmentRemoved(num.clientId, num.number);
      }
      await this.markClientAssignmentRemovedByNumber(num.number);
    }
    await db.delete(smsNumbers).where(eq(smsNumbers.id, id));
  }

  async deleteSmsNumbersByIds(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const nums = await db.select().from(smsNumbers).where(inArray(smsNumbers.id, ids));
    for (const num of nums) {
      if (num.userId) {
        await this.markNumberAssignmentRemoved(num.userId, num.number);
      }
      if (num.clientId) {
        await this.markNumberAssignmentRemoved(num.clientId, num.number);
      }
      await this.markClientAssignmentRemovedByNumber(num.number);
    }
    const result = await db.update(smsNumbers).set({ deletedAt: new Date() }).where(inArray(smsNumbers.id, ids)).returning();
    return result.length;
  }

  async deleteSmsNumbersByUser(userId: string): Promise<void> {
    const activeNumbers = await db.select().from(smsNumbers).where(and(eq(smsNumbers.userId, userId), isNull(smsNumbers.deletedAt)));
    for (const num of activeNumbers) {
      await this.markNumberAssignmentRemoved(userId, num.number);
      if (num.clientId) {
        await this.markNumberAssignmentRemoved(num.clientId, num.number);
      }
      await this.markClientAssignmentRemovedByNumber(num.number);
    }
    await db.update(smsNumbers).set({ deletedAt: new Date() }).where(and(eq(smsNumbers.userId, userId), isNull(smsNumbers.deletedAt)));
  }

  async setRangeMsgLimit(rangeId: string, limit: number): Promise<void> {
    await db.update(smsRanges).set({ rangeMsgLimit: limit } as any).where(eq(smsRanges.id, rangeId));
  }

  async setNumberMsgLimit(numberId: string, limit: number): Promise<void> {
    await db.update(smsNumbers).set({ numberMsgLimit: limit } as any).where(eq(smsNumbers.id, numberId));
  }

  async countMessagesByRange(rangeId: string): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(messageOwnership)
      .where(eq(messageOwnership.rangeId, rangeId));
    return Number(result?.count ?? 0);
  }

  async countMessagesByNumber(number: string): Promise<number> {
    const clean = number.replace(/[^0-9+]/g, '');
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(messages)
      .where(sql`regexp_replace(${messages.number}, '[^0-9+]', '', 'g') = ${clean}`);
    return Number(result?.count ?? 0);
  }

  async enforceMessageLimits(rangeId?: string | null, number?: string | null): Promise<void> {
    console.log(`[limit] enforceMessageLimits ENTRY: rangeId=${rangeId} number=${number}`);
    try {
      // Enforce per-number limits
      if (number) {
        const clean = number.replace(/\D/g, '');
        console.log(`[limit] enforceMessageLimits called: number=${number} clean=${clean}`);
        if (!clean) return;

        // Direct SQL: find active numbers matching this phone number that have a limit set
        const matchingNums = await db
          .select()
          .from(smsNumbers)
          .where(sql`deleted_at IS NULL AND number_msg_limit > 0 AND regexp_replace(number, '[^0-9]', '', 'g') = ${clean}`);

        for (const num of matchingNums) {
          const limit = num.numberMsgLimit ?? 0;
          if (limit <= 0) continue;
          const count = await this.countMessagesByNumber(num.number);
          console.log(`[limit] Number ${num.number}: ${count}/${limit} msgs`);
          if (count >= limit) {
            await this.hardDeleteSmsNumber(num.id);
            console.log(`[limit] ✓ Number ${num.number} HARD DELETED (${count}>=${limit})`);
          }
        }
      }

      // Enforce per-range limits
      if (rangeId) {
        const range = await this.getSmsRange(rangeId);
        if (range) {
          const limit = (range as any).rangeMsgLimit ?? 0;
          if (limit > 0) {
            const count = await this.countMessagesByRange(rangeId);
            console.log(`[limit] Range ${range.name}: ${count}/${limit} msgs`);
            if (count >= limit) {
              await db.update(smsRanges).set({ active: false } as any).where(eq(smsRanges.id, rangeId));
              console.log(`[limit] ✓ Range ${range.name} DEACTIVATED (${count}>=${limit})`);
              await this.unassignSmsNumbersByRange(rangeId);
              console.log(`[limit] ✓ Range ${range.name} numbers unassigned from all users`);
            }
          }
        }
      }
    } catch (err) {
      console.error('[limit] enforceMessageLimits error:', err);
    }
  }

  // Periodic: scan ALL numbers/ranges with limits and enforce
  async enforceAllLimits(): Promise<void> {
    try {
      // Enforce per-number limits
      const numsWithLimits = await db
        .select()
        .from(smsNumbers)
        .where(sql`deleted_at IS NULL AND number_msg_limit > 0`);

      for (const num of numsWithLimits) {
        const limit = num.numberMsgLimit ?? 0;
        if (limit <= 0) continue;
        const count = await this.countMessagesByNumber(num.number);
        if (count >= limit) {
          await this.hardDeleteSmsNumber(num.id);
          console.log(`[limit] ✓ Periodic: number ${num.number} hard deleted (${count}/${limit})`);
        }
      }

      // Enforce per-range limits
      const rangesWithLimits = await db
        .select()
        .from(smsRanges)
        .where(sql`active = true AND range_msg_limit > 0`);

      for (const range of rangesWithLimits) {
        const limit = range.rangeMsgLimit ?? 0;
        if (limit <= 0) continue;
        const count = await this.countMessagesByRange(range.id);
        if (count >= limit) {
          await db.update(smsRanges).set({ active: false } as any).where(eq(smsRanges.id, range.id));
          console.log(`[limit] ✓ Periodic: range ${range.name} deactivated (${count}/${limit})`);
          await this.unassignSmsNumbersByRange(range.id);
          console.log(`[limit] ✓ Periodic: range ${range.name} numbers unassigned from all users`);
        }
      }
    } catch (err) {
      console.error('[limit] enforceAllLimits error:', err);
    }
  }

  // Number Assignment History methods
  async recordNumberAssignment(userId: string, number: string, rangeId?: string, payout?: string, isTest?: boolean): Promise<NumberAssignmentHistory> {
    const existing = await db.select().from(numberAssignmentHistory).where(
      and(
        eq(numberAssignmentHistory.userId, userId),
        eq(numberAssignmentHistory.number, number),
        isNull(numberAssignmentHistory.removedAt)
      )
    ).limit(1);
    if (existing.length > 0) return existing[0];
    const [result] = await db.insert(numberAssignmentHistory).values({
      userId,
      number,
      rangeId: rangeId || null,
      payout: payout || "0.00",
      isTest: isTest || false,
    }).returning();
    return result;
  }

  async markNumberAssignmentRemoved(userId: string, number: string): Promise<void> {
    const cleanNumber = number.replace(/[^0-9+]/g, '');
    const assignments = await db.select().from(numberAssignmentHistory).where(
      and(
        eq(numberAssignmentHistory.userId, userId),
        isNull(numberAssignmentHistory.removedAt)
      )
    );
    for (const a of assignments) {
      const aClean = a.number.replace(/[^0-9+]/g, '');
      if (aClean === cleanNumber || aClean.endsWith(cleanNumber) || cleanNumber.endsWith(aClean)) {
        await db.update(numberAssignmentHistory).set({ removedAt: new Date() }).where(eq(numberAssignmentHistory.id, a.id));
      }
    }
  }

  async markClientAssignmentRemovedByNumber(number: string): Promise<void> {
    const cleanNumber = number.replace(/[^0-9+]/g, '');
    const phones = await db.select().from(phoneNumbers).where(isNotNull(phoneNumbers.clientId));
    for (const p of phones) {
      const pClean = p.number.replace(/[^0-9+]/g, '');
      if (pClean === cleanNumber || pClean.endsWith(cleanNumber) || cleanNumber.endsWith(pClean)) {
        if (p.clientId) {
          await this.markNumberAssignmentRemoved(p.clientId, number);
        }
        break;
      }
    }
  }

  async getNumberAssignmentsByUser(userId: string): Promise<NumberAssignmentHistory[]> {
    return db.select().from(numberAssignmentHistory).where(eq(numberAssignmentHistory.userId, userId));
  }

  async getNumberAssignmentsForAgentAndClients(agentId: string): Promise<NumberAssignmentHistory[]> {
    const agentEntries = await this.getNumberAssignmentsByUser(agentId);
    const agentClients = await this.getClientsByAgent(agentId);
    if (agentClients.length === 0) return agentEntries;
    const clientEntries: NumberAssignmentHistory[] = [];
    for (const client of agentClients) {
      const entries = await this.getNumberAssignmentsByUser(client.id);
      clientEntries.push(...entries);
    }
    return [...agentEntries, ...clientEntries];
  }

  // SMS Test Numbers methods
  async getSmsTestNumbers(): Promise<SmsTestNumber[]> {
    return db.select().from(smsTestNumbers).orderBy(sql`${smsTestNumbers.createdAt} DESC`);
  }

  /**
   * Optimized query for test panel messages.
   * Fetches messages that either:
   * - Have isTestPanel = true, OR
   * - Match any of the given test numbers
   * Filtered by date range and limited to 500 results.
   */
  async getTestPanelMessages(numberList: string[], startDate?: Date, endDate?: Date): Promise<Message[]> {
    const conditions: any[] = [];

    // Condition 1: isTestPanel messages (always include, but respect date filter)
    const testPanelConditions: any[] = [eq(messages.isTestPanel, true)];
    if (startDate) testPanelConditions.push(gte(messages.time, startDate));
    if (endDate) testPanelConditions.push(sql`${messages.time} <= ${endDate}`);

    if (numberList.length > 0) {
      // Condition 2: messages matching test numbers loosely (ignoring '+' prefix)
      // This mimics the old endsWith behavior natively in SQL
      const likeConditions = numberList.map(n => ilike(messages.number, `%${n.replace(/\+/g, '')}`));
      const numberConditions: any[] = [or(...likeConditions)];
      
      if (startDate) numberConditions.push(gte(messages.time, startDate));
      if (endDate) numberConditions.push(sql`${messages.time} <= ${endDate}`);

      conditions.push(
        or(
          and(...testPanelConditions),
          and(...numberConditions)
        )
      );
    } else {
      // No test numbers, only fetch isTestPanel messages
      conditions.push(and(...testPanelConditions));
    }

    return db.select().from(messages)
      .where(and(...conditions))
      .orderBy(desc(messages.time))
      .limit(500);
  }

  async stampTestMessages(numberStr: string) {
    const nums = numberStr.split(",").map((n: string) => n.trim().replace(/\+/g, '')).filter(Boolean);
    for (const n of nums) {
      // We use >= 6 so we don't accidentally match every message if someone types "1"
      if (n.length >= 5) {
        try {
          await db.execute(sql`UPDATE messages SET is_test_panel = true WHERE number LIKE ${'%' + n}`);
        } catch (e) {
          console.error("[storage] Error stamping test messages:", e);
        }
      }
    }
  }

  async getSmsTestNumber(id: string): Promise<SmsTestNumber | undefined> {
    const [result] = await db.select().from(smsTestNumbers).where(eq(smsTestNumbers.id, id));
    return result;
  }

  async createSmsTestNumber(testNumber: InsertSmsTestNumber): Promise<SmsTestNumber> {
    const [result] = await db.insert(smsTestNumbers).values(testNumber).returning();
    await this.stampTestMessages(result.numbers);
    return result;
  }

  async updateSmsTestNumber(id: string, data: Partial<InsertSmsTestNumber>): Promise<SmsTestNumber> {
    const original = await this.getSmsTestNumber(id);
    if (original) {
      await this.stampTestMessages(original.numbers);
    }
    const [result] = await db.update(smsTestNumbers).set(data).where(eq(smsTestNumbers.id, id)).returning();
    if (result.numbers) {
      await this.stampTestMessages(result.numbers);
    }
    return result;
  }

  async deleteSmsTestNumber(id: string): Promise<void> {
    const testNum = await this.getSmsTestNumber(id);
    if (testNum) {
      await this.stampTestMessages(testNum.numbers);
    }
    await db.delete(smsTestNumbers).where(eq(smsTestNumbers.id, id));
  }

  async getSmsProviders(): Promise<SmsProvider[]> {
    return await db.select().from(smsProviders);
  }

  async getSmsProvider(id: string): Promise<SmsProvider | undefined> {
    const result = await db.select().from(smsProviders).where(eq(smsProviders.id, id));
    return result[0];
  }

  async createSmsProvider(provider: InsertSmsProvider): Promise<SmsProvider> {
    const result = await db.insert(smsProviders).values(provider).returning();
    return result[0];
  }

  async updateSmsProvider(id: string, data: Partial<InsertSmsProvider>): Promise<SmsProvider> {
    const result = await db.update(smsProviders).set(data).where(eq(smsProviders.id, id)).returning();
    return result[0];
  }

  async deleteSmsProvider(id: string): Promise<void> {
    // Fix foreign key constraints by deleting dependent records first
    await db.update(smppGatewayGroups).set({ defaultProviderId: null }).where(eq(smppGatewayGroups.defaultProviderId, id));
    await db.delete(smppGatewayUsers).where(eq(smppGatewayUsers.providerId, id));
    await db.delete(httpSmppMessages).where(eq(httpSmppMessages.providerId, id));
    await db.delete(smppLogs).where(eq(smppLogs.providerId, id));
    await db.delete(smppDlrReports).where(eq(smppDlrReports.providerId, id));
    
    await db.delete(smsProviders).where(eq(smsProviders.id, id));
  }

  async getSmppLogs(providerId?: string, limit = 100): Promise<SmppLog[]> {
    if (providerId) {
      return await db.select().from(smppLogs).where(eq(smppLogs.providerId, providerId)).orderBy(sql`${smppLogs.createdAt} DESC`).limit(limit);
    }
    return await db.select().from(smppLogs).orderBy(sql`${smppLogs.createdAt} DESC`).limit(limit);
  }

  async createSmppLog(log: InsertSmppLog): Promise<SmppLog> {
    const [result] = await db.insert(smppLogs).values(log).returning();
    return result;
  }

  async clearSmppLogs(providerId?: string): Promise<void> {
    if (providerId) {
      await db.delete(smppLogs).where(eq(smppLogs.providerId, providerId));
    } else {
      await db.delete(smppLogs);
    }
  }

  // SMPP Gateway Users
  async getSmppGatewayUsers(): Promise<SmppGatewayUser[]> {
    return await db.select().from(smppGatewayUsers);
  }

  async getSmppGatewayUser(id: string): Promise<SmppGatewayUser | undefined> {
    const result = await db.select().from(smppGatewayUsers).where(eq(smppGatewayUsers.id, id));
    return result[0];
  }

  async createSmppGatewayUser(user: InsertSmppGatewayUser): Promise<SmppGatewayUser> {
    const [result] = await db.insert(smppGatewayUsers).values(user).returning();
    return result;
  }

  async updateSmppGatewayUser(id: string, data: Partial<InsertSmppGatewayUser>): Promise<SmppGatewayUser> {
    const [result] = await db.update(smppGatewayUsers).set(data).where(eq(smppGatewayUsers.id, id)).returning();
    return result;
  }

  async deleteSmppGatewayUser(id: string): Promise<void> {
    await db.delete(smppGatewayUsers).where(eq(smppGatewayUsers.id, id));
  }

  // SMPP Gateway Groups
  async getSmppGatewayGroups(): Promise<SmppGatewayGroup[]> {
    return await db.select().from(smppGatewayGroups);
  }

  async getSmppGatewayGroup(id: string): Promise<SmppGatewayGroup | undefined> {
    const result = await db.select().from(smppGatewayGroups).where(eq(smppGatewayGroups.id, id));
    return result[0];
  }

  async createSmppGatewayGroup(group: InsertSmppGatewayGroup): Promise<SmppGatewayGroup> {
    const [result] = await db.insert(smppGatewayGroups).values(group).returning();
    return result;
  }

  async updateSmppGatewayGroup(id: string, data: Partial<InsertSmppGatewayGroup>): Promise<SmppGatewayGroup> {
    const [result] = await db.update(smppGatewayGroups).set(data).where(eq(smppGatewayGroups.id, id)).returning();
    return result;
  }

  async deleteSmppGatewayGroup(id: string): Promise<void> {
    await db.delete(smppGatewayGroups).where(eq(smppGatewayGroups.id, id));
  }

  // SMPP HTTP API Keys
  async getSmppHttpApiKeys(): Promise<SmppHttpApiKey[]> {
    return await db.select().from(smppHttpApiKeys);
  }

  async getSmppHttpApiKey(id: string): Promise<SmppHttpApiKey | undefined> {
    const result = await db.select().from(smppHttpApiKeys).where(eq(smppHttpApiKeys.id, id));
    return result[0];
  }

  async getSmppHttpApiKeyByKey(apiKey: string): Promise<SmppHttpApiKey | undefined> {
    const result = await db.select().from(smppHttpApiKeys).where(eq(smppHttpApiKeys.apiKey, apiKey));
    return result[0];
  }

  async createSmppHttpApiKey(key: InsertSmppHttpApiKey): Promise<SmppHttpApiKey> {
    const [result] = await db.insert(smppHttpApiKeys).values(key).returning();
    return result;
  }

  async updateSmppHttpApiKey(id: string, data: Partial<InsertSmppHttpApiKey>): Promise<SmppHttpApiKey> {
    const [result] = await db.update(smppHttpApiKeys).set(data).where(eq(smppHttpApiKeys.id, id)).returning();
    return result;
  }

  async deleteSmppHttpApiKey(id: string): Promise<void> {
    await db.delete(smppHttpApiKeys).where(eq(smppHttpApiKeys.id, id));
  }

  // SMPP DLR Reports
  async getSmppDlrReports(providerId?: string, limit = 200): Promise<SmppDlrReport[]> {
    if (providerId) {
      return await db.select().from(smppDlrReports).where(eq(smppDlrReports.providerId, providerId)).orderBy(desc(smppDlrReports.createdAt)).limit(limit);
    }
    return await db.select().from(smppDlrReports).orderBy(desc(smppDlrReports.createdAt)).limit(limit);
  }

  async createSmppDlrReport(report: InsertSmppDlrReport): Promise<SmppDlrReport> {
    const [result] = await db.insert(smppDlrReports).values(report).returning();
    return result;
  }

  async clearSmppDlrReports(providerId?: string): Promise<void> {
    if (providerId) {
      await db.delete(smppDlrReports).where(eq(smppDlrReports.providerId, providerId));
    } else {
      await db.delete(smppDlrReports);
    }
  }

  async getPlatformInfo(): Promise<PlatformInfo | undefined> {
    const result = await db.select().from(platformInfo);
    return result[0];
  }

  async updatePlatformInfo(data: Partial<InsertPlatformInfo>): Promise<PlatformInfo> {
    const existing = await this.getPlatformInfo();
    if (existing) {
      const result = await db.update(platformInfo).set({ ...data, updatedAt: new Date() }).where(eq(platformInfo.id, existing.id)).returning();
      return result[0];
    }
    const result = await db.insert(platformInfo).values({ ...data }).returning();
    return result[0];
  }

  async createLoginHistory(entry: InsertLoginHistory): Promise<LoginHistory> {
    const result = await db.insert(loginHistory).values(entry).returning();
    return result[0];
  }

  async getLoginHistory(startDate?: Date, endDate?: Date): Promise<LoginHistory[]> {
    const conditions = [];
    if (startDate) conditions.push(gte(loginHistory.createdAt, startDate));
    if (endDate) conditions.push(sql`${loginHistory.createdAt} <= ${endDate}`);
    
    if (conditions.length > 0) {
      return await db.select().from(loginHistory).where(and(...conditions)).orderBy(desc(loginHistory.createdAt));
    }
    return await db.select().from(loginHistory).orderBy(desc(loginHistory.createdAt));
  }

  async getLoginHistoryByUser(userId: string, startDate?: Date, endDate?: Date): Promise<LoginHistory[]> {
    const conditions = [eq(loginHistory.userId, userId)];
    if (startDate) conditions.push(gte(loginHistory.createdAt, startDate));
    if (endDate) conditions.push(sql`${loginHistory.createdAt} <= ${endDate}`);
    
    return await db.select().from(loginHistory).where(and(...conditions)).orderBy(desc(loginHistory.createdAt));
  }

  static readonly PROTECTED_ADMIN_EMAIL = "Administrator@sms.com";

  async isProtectedAdmin(id: string): Promise<boolean> {
    const user = await this.getUser(id);
    return !!(user && user.email === DatabaseStorage.PROTECTED_ADMIN_EMAIL && user.role === "admin");
  }

  async seedData(): Promise<void> {
    const adminEmail = DatabaseStorage.PROTECTED_ADMIN_EMAIL;
    const existingAdmin = await this.getUserByEmail(adminEmail);
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash("123ahmed", 10);
      await db.insert(users).values({
        firstName: "Admin",
        secondName: "User",
        email: adminEmail,
        username: "admin",
        password: hashedPassword,
        role: "admin",
        isActive: true,
      });
    }

    const existingTester = await this.getUserByUsername("msgtest");
    if (!existingTester) {
      const testerPassword = await bcrypt.hash("msgtest", 10);
      await db.insert(users).values({
        firstName: "Test",
        secondName: "Panel",
        email: "msgtest@sms.com",
        username: "msgtest",
        password: testerPassword,
        role: "tester",
        isActive: true,
      });
    }

    // Backfill number_assignment_history from existing sms_numbers (idempotent)
    const allNums = await db.select().from(smsNumbers);
    for (const n of allNums) {
      if (n.userId) {
        const existing = await db.select().from(numberAssignmentHistory).where(
          and(
            eq(numberAssignmentHistory.userId, n.userId),
            eq(numberAssignmentHistory.number, n.number),
            isNull(numberAssignmentHistory.removedAt)
          )
        ).limit(1);
        if (existing.length === 0) {
          await db.insert(numberAssignmentHistory).values({
            userId: n.userId,
            number: n.number,
            rangeId: n.rangeId || null,
            payout: n.payout || "0.00",
            isTest: n.isTest || false,
            assignedAt: new Date(),
            removedAt: n.deletedAt || null,
          });
        }
      }
    }
  }

  async getHttpEndpoints(): Promise<HttpEndpoint[]> {
    return await db.select().from(httpEndpoints).orderBy(desc(httpEndpoints.createdAt));
  }

  async getHttpEndpoint(id: string): Promise<HttpEndpoint | undefined> {
    const result = await db.select().from(httpEndpoints).where(eq(httpEndpoints.id, id));
    return result[0];
  }

  async getHttpEndpointBySlug(slug: string): Promise<HttpEndpoint | undefined> {
    const result = await db.select().from(httpEndpoints).where(eq(httpEndpoints.slug, slug));
    return result[0];
  }

  async createHttpEndpoint(endpoint: InsertHttpEndpoint): Promise<HttpEndpoint> {
    const result = await db.insert(httpEndpoints).values(endpoint).returning();
    return result[0];
  }

  async updateHttpEndpoint(id: string, data: Partial<InsertHttpEndpoint>): Promise<HttpEndpoint> {
    const result = await db.update(httpEndpoints).set(data).where(eq(httpEndpoints.id, id)).returning();
    return result[0];
  }

  async toggleHttpEndpointActive(id: string, isActive: boolean): Promise<HttpEndpoint> {
    const result = await db.update(httpEndpoints).set({ isActive }).where(eq(httpEndpoints.id, id)).returning();
    return result[0];
  }

  async deleteHttpEndpoint(id: string): Promise<void> {
    await db.delete(httpIncomingLogs).where(eq(httpIncomingLogs.endpointId, id));
    await db.delete(httpEndpoints).where(eq(httpEndpoints.id, id));
  }

  async incrementHttpEndpointStats(id: string, success: boolean): Promise<void> {
    if (success) {
      await db.update(httpEndpoints).set({
        totalRequests: sql`${httpEndpoints.totalRequests} + 1`,
        totalSuccess: sql`${httpEndpoints.totalSuccess} + 1`,
      }).where(eq(httpEndpoints.id, id));
    } else {
      await db.update(httpEndpoints).set({
        totalRequests: sql`${httpEndpoints.totalRequests} + 1`,
        totalFailed: sql`${httpEndpoints.totalFailed} + 1`,
      }).where(eq(httpEndpoints.id, id));
    }
  }

  async getHttpIncomingLogs(filters?: { endpointId?: string; endpointName?: string; status?: string; startDate?: Date; endDate?: Date; ip?: string; search?: string }): Promise<HttpIncomingLog[]> {
    const conditions = [];
    if (filters?.endpointId) conditions.push(eq(httpIncomingLogs.endpointId, filters.endpointId));
    if (filters?.endpointName) conditions.push(eq(httpIncomingLogs.endpointName, filters.endpointName));
    if (filters?.status) conditions.push(eq(httpIncomingLogs.status, filters.status));
    if (filters?.ip) conditions.push(eq(httpIncomingLogs.ipAddress, filters.ip));
    if (filters?.startDate) conditions.push(gte(httpIncomingLogs.createdAt, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${httpIncomingLogs.createdAt} <= ${filters.endDate}`);
    if (filters?.search) {
      conditions.push(or(
        ilike(httpIncomingLogs.body, `%${filters.search}%`),
        ilike(httpIncomingLogs.ipAddress, `%${filters.search}%`),
        ilike(httpIncomingLogs.endpointName, `%${filters.search}%`),
        ilike(httpIncomingLogs.errorMessage, `%${filters.search}%`)
      ));
    }

    if (conditions.length > 0) {
      return await db.select().from(httpIncomingLogs).where(and(...conditions)).orderBy(desc(httpIncomingLogs.createdAt)).limit(1000);
    }
    return await db.select().from(httpIncomingLogs).orderBy(desc(httpIncomingLogs.createdAt)).limit(1000);
  }

  async createHttpIncomingLog(log: InsertHttpIncomingLog): Promise<HttpIncomingLog> {
    const result = await db.insert(httpIncomingLogs).values(log).returning();
    return result[0];
  }

  async clearHttpIncomingLogs(endpointId?: string): Promise<void> {
    if (endpointId) {
      await db.delete(httpIncomingLogs).where(eq(httpIncomingLogs.endpointId, endpointId));
    } else {
      await db.delete(httpIncomingLogs);
    }
  }

  async getHttpSmppMessages(filters?: { endpointId?: string; providerId?: string; status?: string }): Promise<HttpSmppMessage[]> {
    const conditions: unknown[] = [];
    if (filters?.endpointId) conditions.push(eq(httpSmppMessages.endpointId, filters.endpointId));
    if (filters?.providerId) conditions.push(eq(httpSmppMessages.providerId, filters.providerId));
    if (filters?.status) conditions.push(eq(httpSmppMessages.smppStatus, filters.status));
    if (conditions.length > 0) {
      return await db.select().from(httpSmppMessages).where(and(...conditions)).orderBy(desc(httpSmppMessages.createdAt)).limit(500);
    }
    return await db.select().from(httpSmppMessages).orderBy(desc(httpSmppMessages.createdAt)).limit(500);
  }

  async createHttpSmppMessage(msg: InsertHttpSmppMessage): Promise<HttpSmppMessage> {
    const result = await db.insert(httpSmppMessages).values(msg).returning();
    return result[0];
  }

  async updateHttpSmppMessage(id: string, data: Partial<InsertHttpSmppMessage>): Promise<HttpSmppMessage> {
    const result = await db.update(httpSmppMessages).set(data).where(eq(httpSmppMessages.id, id)).returning();
    return result[0];
  }

  async getInactivityNotificationsByUser(userId: string): Promise<InactivityNotification[]> {
    return await db.select().from(inactivityNotifications).where(eq(inactivityNotifications.userId, userId)).orderBy(desc(inactivityNotifications.createdAt));
  }

  async getInactivityNotificationByType(userId: string, type: string): Promise<InactivityNotification | undefined> {
    const result = await db.select().from(inactivityNotifications).where(and(eq(inactivityNotifications.userId, userId), eq(inactivityNotifications.type, type)));
    return result[0];
  }

  async createInactivityNotification(notification: InsertInactivityNotification): Promise<InactivityNotification> {
    const result = await db.insert(inactivityNotifications).values(notification).returning();
    return result[0];
  }

  async getInactiveAgents(days: number): Promise<User[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    return await db.select().from(users).where(
      and(
        eq(users.role, "agent"),
        eq(users.isActive, true),
        sql`${users.lastLogin} IS NOT NULL AND ${users.lastLogin} <= ${cutoffDate}`
      )
    );
  }

  async setUserActive(id: string, isActive: boolean): Promise<void> {
    await db.update(users).set({ isActive }).where(eq(users.id, id));
  }

  async getHttpIncomingProviders(): Promise<HttpIncomingProvider[]> {
    return db.select().from(httpIncomingProviders).orderBy(desc(httpIncomingProviders.createdAt));
  }

  async getHttpIncomingProviderBySlug(slug: string): Promise<HttpIncomingProvider | undefined> {
    const result = await db.select().from(httpIncomingProviders).where(eq(httpIncomingProviders.slug, slug));
    return result[0];
  }

  async getHttpIncomingProvider(id: string): Promise<HttpIncomingProvider | undefined> {
    const result = await db.select().from(httpIncomingProviders).where(eq(httpIncomingProviders.id, id));
    return result[0];
  }

  async createHttpIncomingProvider(data: InsertHttpIncomingProvider): Promise<HttpIncomingProvider> {
    const result = await db.insert(httpIncomingProviders).values(data).returning();
    return result[0];
  }

  async updateHttpIncomingProvider(id: string, data: Partial<InsertHttpIncomingProvider>): Promise<HttpIncomingProvider> {
    const result = await db.update(httpIncomingProviders).set(data).where(eq(httpIncomingProviders.id, id)).returning();
    return result[0];
  }

  async deleteHttpIncomingProvider(id: string): Promise<void> {
    await db.delete(httpIncomingProviders).where(eq(httpIncomingProviders.id, id));
  }

  async getHttpIncomingMessages(filters?: { providerId?: string; limit?: number }): Promise<HttpIncomingMessage[]> {
    let query = db.select().from(httpIncomingMessages).$dynamic();
    if (filters?.providerId) {
      query = query.where(eq(httpIncomingMessages.providerId, filters.providerId));
    }
    query = query.orderBy(desc(httpIncomingMessages.createdAt)).limit(filters?.limit || 200);
    return query;
  }

  async createHttpIncomingMessage(data: InsertHttpIncomingMessage): Promise<HttpIncomingMessage> {
    const result = await db.insert(httpIncomingMessages).values(data).returning();
    return result[0];
  }

  async checkDuplicateIncomingMessage(providerId: string, uniqueId: string): Promise<boolean> {
    if (!uniqueId) return false;
    const result = await db.select({ id: httpIncomingMessages.id })
      .from(httpIncomingMessages)
      .where(and(eq(httpIncomingMessages.providerId, providerId), eq(httpIncomingMessages.uniqueId, uniqueId)))
      .limit(1);
    return result.length > 0;
  }

  async incrementProviderReceived(id: string, ip: string): Promise<void> {
    await db.update(httpIncomingProviders).set({
      totalReceived: sql`${httpIncomingProviders.totalReceived} + 1`,
      lastIp: ip,
      lastReceivedAt: new Date(),
    }).where(eq(httpIncomingProviders.id, id));
  }

  async getDlrMessages(filters?: { status?: string; limit?: number }): Promise<DlrMessage[]> {
    let query = db.select().from(dlrMessages).$dynamic();
    if (filters?.status && filters.status !== "all") {
      query = query.where(eq(dlrMessages.status, filters.status));
    }
    query = query.orderBy(desc(dlrMessages.createdAt)).limit(filters?.limit ?? 500);
    return query;
  }

  async createDlrMessage(data: InsertDlrMessage): Promise<DlrMessage> {
    const [result] = await db.insert(dlrMessages).values(data).returning();
    return result;
  }

  async clearDlrMessages(): Promise<void> {
    await db.delete(dlrMessages);
  }

  async getIncomingMessages(filters?: { status?: string; limit?: number }): Promise<IncomingMessage[]> {
    let query = db.select().from(incomingMessages).$dynamic();
    if (filters?.status && filters.status !== "all") {
      query = query.where(eq(incomingMessages.status, filters.status));
    }
    query = query.orderBy(desc(incomingMessages.createdAt)).limit(filters?.limit ?? 500);
    return query;
  }

  async createIncomingMessage(data: InsertIncomingMessage): Promise<IncomingMessage> {
    const [result] = await db.insert(incomingMessages).values(data).returning();
    return result;
  }

  async clearIncomingMessages(): Promise<void> {
    await db.delete(incomingMessages);
  }

  async getTimeSettings(): Promise<TimeSetting[]> {
    return db.select().from(timeSettings);
  }

  async getTimeSetting(counterType: string): Promise<TimeSetting | undefined> {
    const result = await db.select().from(timeSettings).where(eq(timeSettings.counterType, counterType));
    return result[0];
  }

  async upsertTimeSetting(counterType: string, data: { resetHour: number; resetMinute: number; isEnabled: boolean }): Promise<TimeSetting> {
    const existing = await this.getTimeSetting(counterType);
    if (existing) {
      const result = await db.update(timeSettings)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(timeSettings.counterType, counterType))
        .returning();
      return result[0];
    }
    const result = await db.insert(timeSettings)
      .values({ counterType, ...data })
      .returning();
    return result[0];
  }

  async updateTimeSettingLastReset(counterType: string): Promise<void> {
    await db.update(timeSettings)
      .set({ lastResetAt: new Date(), updatedAt: new Date() })
      .where(eq(timeSettings.counterType, counterType));
  }

  async deleteMessagesBeforeDate(beforeDate: Date): Promise<number> {
    const result = await db.delete(messages)
      .where(
        and(
          sql`${messages.time} < ${beforeDate}`,
          eq(messages.isTestPanel, false)
        )
      )
      .returning();
    return result.length;
  }

  async getWithdrawLogs(filters?: { userId?: string; rangeId?: string; ip?: string; startDate?: Date; endDate?: Date; search?: string }): Promise<WithdrawLog[]> {
    const conditions: unknown[] = [];
    if (filters?.userId) conditions.push(eq(withdrawLogs.userId, filters.userId));
    if (filters?.rangeId) conditions.push(eq(withdrawLogs.rangeId, filters.rangeId));
    if (filters?.ip) conditions.push(eq(withdrawLogs.ipAddress, filters.ip));
    if (filters?.startDate) conditions.push(gte(withdrawLogs.createdAt, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${withdrawLogs.createdAt} <= ${filters.endDate}`);
    if (filters?.search) {
      conditions.push(or(
        ilike(withdrawLogs.username, `%${filters.search}%`),
        ilike(withdrawLogs.rangeName, `%${filters.search}%`),
        ilike(withdrawLogs.ipAddress, `%${filters.search}%`)
      ));
    }
    if (conditions.length > 0) {
      return db.select().from(withdrawLogs).where(and(...conditions)).orderBy(desc(withdrawLogs.createdAt));
    }
    return db.select().from(withdrawLogs).orderBy(desc(withdrawLogs.createdAt));
  }

  async createWithdrawLog(log: InsertWithdrawLog): Promise<WithdrawLog> {
    const result = await db.insert(withdrawLogs).values(log).returning();
    return result[0];
  }

  async getFailedLoginLogs(filters?: { ip?: string; username?: string; startDate?: Date; endDate?: Date; search?: string }): Promise<FailedLoginLog[]> {
    const conditions: unknown[] = [];
    if (filters?.ip) conditions.push(eq(failedLoginLogs.ipAddress, filters.ip));
    if (filters?.username) conditions.push(ilike(failedLoginLogs.usernameAttempted, `%${filters.username}%`));
    if (filters?.startDate) conditions.push(gte(failedLoginLogs.createdAt, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${failedLoginLogs.createdAt} <= ${filters.endDate}`);
    if (filters?.search) {
      conditions.push(or(
        ilike(failedLoginLogs.usernameAttempted, `%${filters.search}%`),
        ilike(failedLoginLogs.ipAddress, `%${filters.search}%`),
        ilike(failedLoginLogs.failureReason, `%${filters.search}%`)
      ));
    }
    if (conditions.length > 0) {
      return db.select().from(failedLoginLogs).where(and(...conditions)).orderBy(desc(failedLoginLogs.createdAt));
    }
    return db.select().from(failedLoginLogs).orderBy(desc(failedLoginLogs.createdAt));
  }

  async createFailedLoginLog(log: InsertFailedLoginLog): Promise<FailedLoginLog> {
    const result = await db.insert(failedLoginLogs).values(log).returning();
    return result[0];
  }

  async getFailedLoginAttemptsByIp(ip: string, sinceMinutes: number = 15): Promise<number> {
    const since = new Date(Date.now() - sinceMinutes * 60 * 1000);
    const result = await db.select().from(failedLoginLogs)
      .where(and(
        eq(failedLoginLogs.ipAddress, ip),
        gte(failedLoginLogs.createdAt, since)
      ));
    return result.length;
  }

  // ✅ الدالة الجديدة المضافة
  async getFailedLoginAttemptsByUsername(username: string, sinceMinutes: number = 15): Promise<number> {
    const since = new Date(Date.now() - sinceMinutes * 60 * 1000);
    const result = await db.select().from(failedLoginLogs)
      .where(and(
        eq(failedLoginLogs.usernameAttempted, username),
        gte(failedLoginLogs.createdAt, since)
      ));
    return result.length;
  }

  async resolveMessageOwnership(numberText: string, receivedAt: Date): Promise<{
    ownerUserId: string | null;
    ownerRole: string;
    agentId: string | null;
    clientId: string | null;
    rangeId: string | null;
    rangeName: string | null;
    numberId: string | null;
    payout: string;
    agentPayout: string;
    clientPayout: string;
    currency: string;
  }> {
    const cleanNumber = numberText.replace(/[^0-9+]/g, '');
    if (!cleanNumber) {
      return { ownerUserId: null, ownerRole: 'UNASSIGNED', agentId: null, clientId: null, rangeId: null, rangeName: null, numberId: null, payout: '0.00', agentPayout: '0.00', clientPayout: '0.00', currency: 'USD' };
    }

    const allSmsNums = await db.select().from(smsNumbers);
    const matched = allSmsNums.find(row => {
      const dbClean = row.number.replace(/[^0-9+]/g, '');
      return dbClean.length > 0 && (dbClean === cleanNumber || dbClean.endsWith(cleanNumber) || cleanNumber.endsWith(dbClean));
    });

    if (!matched) {
      return { ownerUserId: null, ownerRole: 'UNASSIGNED', agentId: null, clientId: null, rangeId: null, rangeName: null, numberId: null, payout: '0.00', agentPayout: '0.00', clientPayout: '0.00', currency: 'USD' };
    }

    let rangeName: string | null = null;
    let currency = 'USD';
    let rangeAgentPayout: string | null = null;
    let rangePayout: string | null = null;
    if (matched.rangeId) {
      const rangeResult = await db.select().from(smsRanges).where(eq(smsRanges.id, matched.rangeId)).limit(1);
      if (rangeResult.length > 0) {
        rangeName = rangeResult[0].name;
        currency = rangeResult[0].currency || 'USD';
        rangeAgentPayout = rangeResult[0].agentPayout || null;
        rangePayout = rangeResult[0].payout || null;
      }
    }
    const resolvedAgentPayout = rangeAgentPayout ?? matched.agentPayout ?? '0.00';
    // Use smsNumber payout; fallback to range payout when smsNumber payout is 0
    const isZeroPayout = (v: string | null | undefined) => !v || parseFloat(v) === 0;
    const resolvedPayout = isZeroPayout(matched.payout) ? (rangePayout ?? matched.payout ?? '0.00') : (matched.payout ?? '0.00');
    const resolvedClientPayout = isZeroPayout(matched.clientPayout) ? (resolvedAgentPayout ?? '0.00') : (matched.clientPayout ?? '0.00');

    if (matched.isTest) {
      const testUsers = await db.select().from(users).where(eq(users.role, 'tester')).limit(1);
      return {
        ownerUserId: testUsers.length > 0 ? testUsers[0].id : null,
        ownerRole: 'TEST',
        agentId: null,
        clientId: null,
        rangeId: matched.rangeId,
        rangeName,
        numberId: matched.id,
        payout: resolvedPayout,
        agentPayout: resolvedAgentPayout,
        clientPayout: resolvedClientPayout,
        currency,
      };
    }

    const allAssignments = await db.select().from(numberAssignmentHistory)
      .where(eq(numberAssignmentHistory.number, matched.number));

    const matchingAssignment = allAssignments
      .filter(a => {
        const assignedAt = a.assignedAt ? new Date(a.assignedAt) : null;
        const removedAt = a.removedAt ? new Date(a.removedAt) : null;
        if (assignedAt && receivedAt < assignedAt) return false;
        if (removedAt && receivedAt > removedAt) return false;
        return true;
      })
      .sort((a, b) => {
        const ta = a.assignedAt ? new Date(a.assignedAt).getTime() : 0;
        const tb = b.assignedAt ? new Date(b.assignedAt).getTime() : 0;
        return tb - ta;
      })[0];

    if (matchingAssignment) {
      const ownerUser = await db.select().from(users).where(eq(users.id, matchingAssignment.userId)).limit(1);

      if (ownerUser.length === 0) {
        // Not in users table, likely a client in the clients table
        const clientRecord = await db.select().from(clients).where(eq(clients.id, matchingAssignment.userId)).limit(1);
        const agentId = clientRecord.length > 0 ? clientRecord[0].agentId : matched.userId || null;
        return {
          ownerUserId: agentId, // For clients, the 'owner' in terms of system hierarchy is the agent
          ownerRole: 'CLIENT',
          agentId,
          clientId: matchingAssignment.userId,
          rangeId: matched.rangeId,
          rangeName,
          numberId: matched.id,
          payout: resolvedPayout,
          agentPayout: resolvedAgentPayout,
          clientPayout: matchingAssignment.payout || resolvedClientPayout, // Use recorded assignment payout
          currency,
        };
      }

      const ownerRole = ownerUser[0].role === 'client' ? 'CLIENT' : 'AGENT';

      let agentId: string | null = null;
      if (ownerRole === 'CLIENT' && ownerUser[0].createdBy) {
        agentId = ownerUser[0].createdBy;
      } else if (ownerRole === 'AGENT') {
        agentId = matchingAssignment.userId;
      }

      if (!agentId && matched.clientId) {
        const clientRecord = await db.select().from(clients).where(eq(clients.id, matched.clientId)).limit(1);
        if (clientRecord.length > 0 && clientRecord[0].agentId) {
          agentId = clientRecord[0].agentId;
        }
      }

      return {
        ownerUserId: matchingAssignment.userId,
        ownerRole,
        agentId,
        clientId: ownerRole === 'CLIENT' ? (matchingAssignment.userId || matched.clientId) : null,
        rangeId: matched.rangeId,
        rangeName,
        numberId: matched.id,
        payout: resolvedPayout,
        agentPayout: resolvedAgentPayout,
        clientPayout: ownerRole === 'CLIENT' ? (matchingAssignment.payout || resolvedClientPayout) : resolvedClientPayout,
        currency,
      };
    }

    if (matched.clientId) {
      const clientRecord = await db.select().from(clients).where(eq(clients.id, matched.clientId)).limit(1);
      const agentId = clientRecord.length > 0 ? clientRecord[0].agentId : matched.userId || null;
      return {
        ownerUserId: agentId,
        ownerRole: 'CLIENT',
        agentId: agentId || matched.userId || null,
        clientId: matched.clientId,
        rangeId: matched.rangeId,
        rangeName,
        numberId: matched.id,
        payout: resolvedPayout,
        agentPayout: resolvedAgentPayout,
        clientPayout: resolvedClientPayout,
        currency,
      };
    }

    let agentName: string | null = null;
    if (matched.userId) {
      const agentUser = await db.select({ firstName: users.firstName, secondName: users.secondName, username: users.username, role: users.role })
        .from(users).where(eq(users.id, matched.userId)).limit(1);
      if (agentUser.length > 0) {
        const u = agentUser[0];
        if (u.role === 'admin') {
          agentName = 'admin';
        } else if (u.role === 'tester' || u.role === 'sub_admin') {
          agentName = u.username || 'System Account';
        } else {
          agentName = `${u.firstName || u.username || ''} ${u.secondName || ''}`.trim();
        }
      }
    }

    let clientName: string | null = null;
    if (matched.clientId) {
      const clientResult = await db.select({ name: clients.name, username: clients.username })
        .from(clients).where(eq(clients.id, matched.clientId)).limit(1);
      if (clientResult.length > 0) {
        clientName = clientResult[0].name || clientResult[0].username || null;
      }
    }

    if (matched.userId) {
      return {
        ownerUserId: matched.userId,
        ownerRole: (matched.isTest || matched.userId.includes('test')) ? 'TEST' : 'AGENT',
        agentId: matched.userId,
        clientId: matched.clientId,
        rangeId: matched.rangeId,
        rangeName,
        numberId: matched.id,
        payout: resolvedPayout,
        agentPayout: resolvedAgentPayout,
        clientPayout: resolvedClientPayout,
        currency,
        agentName,
        clientName,
      };
    }

    return {
      ownerUserId: null,
      ownerRole: 'UNASSIGNED',
      agentId: null,
      clientId: null,
      rangeId: matched.rangeId,
      rangeName,
      numberId: matched.id,
      payout: resolvedPayout,
      agentPayout: resolvedAgentPayout,
      clientPayout: resolvedClientPayout,
      currency,
    };
  }

  async createMessageOwnership(data: InsertMessageOwnership): Promise<MessageOwnership> {
    const result = await db.insert(messageOwnership).values(data).returning();

    // Auto-update agent balance when a message with non-zero agentPayout is recorded
    if (data.agentId) {
      const agentEarning = parseFloat(data.agentPayout || '0');
      if (agentEarning > 0) {
        const currency = (data.currency || 'USD').toUpperCase();
        if (currency === 'EUR') {
          await db.update(users)
            .set({ eurBalance: sql`COALESCE(CAST(${users.eurBalance} AS numeric), 0) + ${agentEarning}` })
            .where(eq(users.id, data.agentId));
        } else if (currency === 'GBP') {
          await db.update(users)
            .set({ gbpBalance: sql`COALESCE(CAST(${users.gbpBalance} AS numeric), 0) + ${agentEarning}` })
            .where(eq(users.id, data.agentId));
        } else if (currency === 'EGP') {
          await db.update(users)
            .set({ egpBalance: sql`COALESCE(CAST(${users.egpBalance} AS numeric), 0) + ${agentEarning}` })
            .where(eq(users.id, data.agentId));
        } else {
          // Default: USD
          await db.update(users)
            .set({ usdBalance: sql`COALESCE(CAST(${users.usdBalance} AS numeric), 0) + ${agentEarning}` })
            .where(eq(users.id, data.agentId));
        }
      }
    }

    return result[0];
  }

  async getMessageOwnershipByMessage(messageId: string): Promise<MessageOwnership | undefined> {
    const results = await db.select().from(messageOwnership).where(eq(messageOwnership.messageId, messageId)).limit(1);
    return results[0];
  }

  async getMessagesWithOwnership(filters: {
    ownerUserId?: string;
    agentId?: string;
    clientId?: string;
    includeAgentOwn?: boolean;
    ownerRole?: string;
    excludeTest?: boolean;
    rangeId?: string;
    startDate?: Date;
    endDate?: Date;
    searchNumber?: string;
    searchCli?: string;
    provider?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ messages: Record<string, unknown>[]; total: number }> {
    const conditions: unknown[] = [];
    if (filters.excludeTest) conditions.push(ne(messageOwnership.ownerRole, 'TEST'));
    if (filters.clientId) {
      conditions.push(eq(messageOwnership.clientId, filters.clientId));
    } else if (filters.ownerUserId && !filters.agentId) {
      conditions.push(eq(messageOwnership.ownerUserId, filters.ownerUserId));
    }
    if (filters.agentId) {
      if (filters.includeAgentOwn) {
        conditions.push(or(
          eq(messageOwnership.agentId, filters.agentId),
          and(eq(messageOwnership.ownerUserId, filters.agentId), eq(messageOwnership.ownerRole, 'AGENT'))
        ));
      } else {
        conditions.push(eq(messageOwnership.agentId, filters.agentId));
      }
    }
    if (filters.ownerRole) conditions.push(eq(messageOwnership.ownerRole, filters.ownerRole));
    if (filters.rangeId) conditions.push(eq(messageOwnership.rangeId, filters.rangeId));
    if (filters.startDate) conditions.push(gte(messages.time, filters.startDate));
    if (filters.endDate) conditions.push(sql`${messages.time} <= ${filters.endDate}`);
    if (filters.searchNumber) conditions.push(sql`${messages.number} ILIKE ${'%' + filters.searchNumber + '%'}`);
    if (filters.searchCli) conditions.push(sql`${messages.cllr} ILIKE ${'%' + filters.searchCli + '%'}`);
    if (filters.provider && filters.provider !== 'all') conditions.push(eq(messages.provider, filters.provider));

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db.select({ count: sql<number>`count(*)::int` })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(where);

    const rows = await db.select({
      id: messages.id,
      time: messages.time,
      country: messages.country,
      number: messages.number,
      cllr: messages.cllr,
      content: messages.content,
      payout: messageOwnership.payout,
      agentPayout: messageOwnership.agentPayout,
      clientPayout: messageOwnership.clientPayout,
      currency: messageOwnership.currency,
      ownerUserId: messageOwnership.ownerUserId,
      ownerRole: messageOwnership.ownerRole,
      agentId: messageOwnership.agentId,
      clientId: messageOwnership.clientId,
      rangeId: messageOwnership.rangeId,
      rangeName: messageOwnership.rangeName,
      provider: messages.provider,
      type: messages.type,
      cause: messages.cause,
    })
    .from(messageOwnership)
    .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
    .where(where)
    .orderBy(desc(messages.time))
    .limit(filters.limit || 500)
    .offset(filters.offset || 0);

    return { messages: rows, total: countResult.count };
  }

  async getMessageStatsFromOwnership(filters: {
    ownerUserId?: string;
    agentId?: string;
    clientId?: string;
    includeAgentOwn?: boolean;
    ownerRole?: string;
    excludeTest?: boolean;
  }): Promise<{ today: number; yesterday: number; week: number; month: number; year: number }> {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

    const buildConditions = (dateFilter?: Date) => {
      const conds: unknown[] = [];
      if (filters.excludeTest) {
        conds.push(ne(messageOwnership.ownerRole, 'TEST'));
      }
      if (filters.clientId) {
        conds.push(eq(messageOwnership.clientId, filters.clientId));
      } else if (filters.ownerUserId && !filters.agentId) {
        conds.push(eq(messageOwnership.ownerUserId, filters.ownerUserId));
      }
      if (filters.ownerRole) {
        conds.push(eq(messageOwnership.ownerRole, filters.ownerRole));
      }
      if (filters.agentId) {
        if (filters.includeAgentOwn) {
          conds.push(or(
            eq(messageOwnership.agentId, filters.agentId),
            and(eq(messageOwnership.ownerUserId, filters.agentId), eq(messageOwnership.ownerRole, 'AGENT'))
          ));
        } else {
          conds.push(eq(messageOwnership.agentId, filters.agentId));
        }
      }
      if (dateFilter) conds.push(gte(messages.time, dateFilter));
      return conds.length > 0 ? and(...conds) : undefined;
    };

    const countQuery = async (dateFilter?: Date, endDate?: Date) => {
      const conds = buildConditions(dateFilter) ? [buildConditions(dateFilter)!] : [];
      if (endDate) conds.push(sql`${messages.time} < ${endDate}`);
      const where = conds.length > 0 ? and(...conds) : undefined;
      const [result] = await db.select({ count: sql<number>`count(*)::int` })
        .from(messageOwnership)
        .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
        .where(where);
      return result.count;
    };

    const [today, yesterday, week, month, year] = await Promise.all([
      countQuery(todayStart),
      countQuery(yesterdayStart, todayStart),
      countQuery(weekStart),
      countQuery(monthStart),
      countQuery(yearStart),
    ]);

    return { today, yesterday, week, month, year };
  }

  async getMonthlyPayout(filters: {
    agentId?: string;
    clientId?: string;
    ownerUserId?: string;
    includeAgentOwn?: boolean;
    ownerRole?: string;
    excludeTest?: boolean;
  }): Promise<number> {
    const now = new Date();
    // Use start of day UTC to avoid drifting balance during the same day
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const monthStart = new Date(dayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    const conds: unknown[] = [gte(messages.time, monthStart)];
    if (filters.excludeTest) conds.push(ne(messageOwnership.ownerRole, 'TEST'));
    if (filters.clientId) {
      conds.push(eq(messageOwnership.clientId, filters.clientId));
    } else if (filters.ownerUserId && !filters.agentId) {
      conds.push(eq(messageOwnership.ownerUserId, filters.ownerUserId));
    }
    if (filters.ownerRole) conds.push(eq(messageOwnership.ownerRole, filters.ownerRole));
    if (filters.agentId) {
      if (filters.includeAgentOwn) {
        conds.push(or(
          eq(messageOwnership.agentId, filters.agentId),
          and(eq(messageOwnership.ownerUserId, filters.agentId), eq(messageOwnership.ownerRole, 'AGENT'))
        ));
      } else {
        conds.push(eq(messageOwnership.agentId, filters.agentId));
      }
    }
    const payoutField = filters.clientId
      ? sql<number>`COALESCE(SUM(CAST(${messageOwnership.clientPayout} AS NUMERIC)), 0)`
      : sql<number>`COALESCE(SUM(CAST(${messageOwnership.agentPayout} AS NUMERIC)), 0)`;
    const [result] = await db.select({ total: payoutField })
      .from(messageOwnership)
      .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
      .where(and(...conds));
    return Number(result?.total ?? 0);
  }

  async getChartDataFromOwnership(filters: {
    ownerUserId?: string;
    agentId?: string;
    clientId?: string;
    includeAgentOwn?: boolean;
    ownerRole?: string;
    excludeTest?: boolean;
  }): Promise<{ day: string; count: number }[]> {
    const now = new Date();
    const result: { day: string; count: number }[] = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setUTCDate(date.getUTCDate() - i);
      const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

      const conds: unknown[] = [gte(messages.time, dayStart), sql`${messages.time} < ${dayEnd}`];
      if (filters.excludeTest) {
        conds.push(ne(messageOwnership.ownerRole, 'TEST'));
      }
      if (filters.clientId) {
        conds.push(eq(messageOwnership.clientId, filters.clientId));
      } else if (filters.ownerUserId && !filters.agentId) {
        conds.push(eq(messageOwnership.ownerUserId, filters.ownerUserId));
      }
      if (filters.ownerRole) {
        conds.push(eq(messageOwnership.ownerRole, filters.ownerRole));
      }
      if (filters.agentId) {
        if (filters.includeAgentOwn) {
          conds.push(or(
            eq(messageOwnership.agentId, filters.agentId),
            and(eq(messageOwnership.ownerUserId, filters.agentId), eq(messageOwnership.ownerRole, 'AGENT'))
          ));
        } else {
          conds.push(eq(messageOwnership.agentId, filters.agentId));
        }
      }

      const [countResult] = await db.select({ count: sql<number>`count(*)::int` })
        .from(messageOwnership)
        .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
        .where(and(...conds));

      result.push({ day: dayNames[date.getUTCDay()], count: countResult.count });
    }
    return result;
  }

  async createAuditLog(data: InsertAuditLog): Promise<AuditLog> {
    const result = await db.insert(auditLogs).values(data).returning();
    return result[0];
  }

  async getAuditLogs(filters?: { actorUserId?: string; entityType?: string; startDate?: Date; endDate?: Date; limit?: number; offset?: number }): Promise<{ logs: AuditLog[]; total: number }> {
    const conditions: unknown[] = [];
    if (filters?.actorUserId) conditions.push(eq(auditLogs.actorUserId, filters.actorUserId));
    if (filters?.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType));
    if (filters?.startDate) conditions.push(gte(auditLogs.createdAt, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${auditLogs.createdAt} <= ${filters.endDate}`);
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [countResult] = await db.select({ count: sql<number>`count(*)::int` }).from(auditLogs).where(where);
    const logs = await db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(filters?.limit || 100).offset(filters?.offset || 0);
    return { logs, total: countResult.count };
  }

  async createWithdrawRequest(data: InsertWithdrawRequest): Promise<WithdrawRequest> {
    const result = await db.insert(withdrawRequests).values(data).returning();
    return result[0];
  }

  async getWithdrawRequests(filters?: { agentId?: string; status?: string; limit?: number; offset?: number }): Promise<{ requests: WithdrawRequest[]; total: number }> {
    const conditions: unknown[] = [];
    if (filters?.agentId) conditions.push(eq(withdrawRequests.agentId, filters.agentId));
    if (filters?.status) conditions.push(eq(withdrawRequests.status, filters.status));
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [countResult] = await db.select({ count: sql<number>`count(*)::int` }).from(withdrawRequests).where(where);
    const requests = await db.select().from(withdrawRequests).where(where).orderBy(desc(withdrawRequests.createdAt)).limit(filters?.limit || 50).offset(filters?.offset || 0);
    return { requests, total: countResult.count };
  }

  async getWithdrawRequest(id: string): Promise<WithdrawRequest | undefined> {
    const results = await db.select().from(withdrawRequests).where(eq(withdrawRequests.id, id)).limit(1);
    return results[0];
  }

  async updateWithdrawRequestStatus(id: string, status: string, reviewedBy: string): Promise<WithdrawRequest> {
    const result = await db.update(withdrawRequests).set({
      status,
      reviewedBy,
      reviewedAt: new Date(),
    }).where(eq(withdrawRequests.id, id)).returning();
    return result[0];
  }

  async backfillMessageOwnership(): Promise<number> {
    const existingOwnership = await db.select({ messageId: messageOwnership.messageId }).from(messageOwnership);
    const existingSet = new Set(existingOwnership.map(o => o.messageId));

    const allMessages = await db.select().from(messages).orderBy(desc(messages.time));
    let count = 0;

    for (const msg of allMessages) {
      if (existingSet.has(msg.id)) continue;
      try {
        const receivedAt = msg.time ? new Date(msg.time) : new Date();
        const ownership = await this.resolveMessageOwnership(msg.number || '', receivedAt);
        await this.createMessageOwnership({
          messageId: msg.id,
          ownerUserId: ownership.ownerUserId,
          ownerRole: ownership.ownerRole,
          agentId: ownership.agentId,
          clientId: ownership.clientId,
          rangeId: ownership.rangeId,
          rangeName: ownership.rangeName,
          numberId: ownership.numberId,
          payout: ownership.payout,
          agentPayout: ownership.agentPayout,
          clientPayout: ownership.clientPayout,
          currency: ownership.currency,
        });
        count++;
      } catch {
        // skip errors for individual messages
      }
    }
    return count;
  }

  async getPaymentWithdrawals(filters: { agentId?: string; status?: string; limit?: number; offset?: number } = {}): Promise<{ withdrawals: Record<string, unknown>[]; total: number }> {
    const { paymentWithdrawals } = await import("@shared/schema");
    const { eq: eqFn, desc, and, count: countFn } = await import("drizzle-orm");
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;
    const conds: unknown[] = [];
    if (filters.agentId) conds.push(eqFn(paymentWithdrawals.agentId, filters.agentId));
    if (filters.status) conds.push(eqFn(paymentWithdrawals.status, filters.status));
    const whereClause = conds.length > 0 ? and(...conds) : undefined;
    const [{ total }] = await db.select({ total: countFn() }).from(paymentWithdrawals).where(whereClause as any);
    const withdrawals = await db.select().from(paymentWithdrawals).where(whereClause as any).orderBy(desc(paymentWithdrawals.createdAt)).limit(limit).offset(offset);
    return { withdrawals, total: Number(total) };
  }

  async getPaymentWithdrawal(id: string): Promise<any | undefined> {
    const { paymentWithdrawals } = await import("@shared/schema");
    const { eq: eqFn } = await import("drizzle-orm");
    const [w] = await db.select().from(paymentWithdrawals).where(eqFn(paymentWithdrawals.id, id));
    return w;
  }

  async createPaymentWithdrawal(data: { agentId: string; agentName?: string; amountUsd: string; amountEgp?: string; currency?: string; exchangeRate?: string; methodId?: string; methodName?: string; accountDetails?: string }): Promise<any> {
    const { paymentWithdrawals } = await import("@shared/schema");
    const [w] = await db.insert(paymentWithdrawals).values({
      agentId: data.agentId,
      agentName: data.agentName || null,
      amountUsd: data.amountUsd,
      amountEgp: data.amountEgp || null,
      currency: data.currency || "USD",
      exchangeRate: data.exchangeRate || null,
      methodId: data.methodId || null,
      methodName: data.methodName || null,
      accountDetails: data.accountDetails || null,
      status: "pending",
    } as any).returning();
    return w;
  }

  async updatePaymentWithdrawal(id: string, data: Partial<{ status: string; proofImageUrl: string; adminNote: string; reviewedBy: string; reviewedAt: Date }>): Promise<any> {
    const { paymentWithdrawals } = await import("@shared/schema");
    const { eq: eqFn } = await import("drizzle-orm");
    const [w] = await db.update(paymentWithdrawals).set(data as any).where(eqFn(paymentWithdrawals.id, id)).returning();
    return w;
  }

  async getTotalApprovedWithdrawals(agentId: string): Promise<number> {
    const { paymentWithdrawals } = await import("@shared/schema");
    const { eq: eqFn, and: andFn, sql: sqlFn } = await import("drizzle-orm");
    const [result] = await db.select({
      total: sqlFn<number>`COALESCE(SUM(CAST(${paymentWithdrawals.amountUsd} AS NUMERIC)), 0)`,
    })
      .from(paymentWithdrawals)
      .where(andFn(
        eqFn(paymentWithdrawals.agentId, agentId),
        eqFn(paymentWithdrawals.status, "approved")
      ));
    return Number(result?.total ?? 0);
  }

  async getHttpForwardingRules(): Promise<HttpForwardingRule[]> {
    return db.select().from(httpForwardingRules).orderBy(desc(httpForwardingRules.createdAt));
  }

  async getHttpForwardingRulesByAgent(agentId: string): Promise<HttpForwardingRule[]> {
    return db.select().from(httpForwardingRules).where(eq(httpForwardingRules.agentId, agentId));
  }

  async createHttpForwardingRule(data: InsertHttpForwardingRule): Promise<HttpForwardingRule> {
    const [rule] = await db.insert(httpForwardingRules).values(data).returning();
    return rule;
  }

  async updateHttpForwardingRule(id: string, data: Partial<InsertHttpForwardingRule>): Promise<HttpForwardingRule | undefined> {
    const [rule] = await db.update(httpForwardingRules).set(data).where(eq(httpForwardingRules.id, id)).returning();
    return rule;
  }

  async deleteHttpForwardingRule(id: string): Promise<void> {
    await db.delete(httpForwardingRules).where(eq(httpForwardingRules.id, id));
  }

  /**
   * Recalculates every agent's balance by summing agentPayout from message_ownership.
   * Safe to run on startup — ensures CDR totals always match the stored balance,
   * including after a fresh deployment with existing data.
   */
  async recalculateAgentBalances(): Promise<void> {
    await db.execute(sql`
      UPDATE users
      SET
        usd_balance = COALESCE((
          SELECT SUM(CAST(agent_payout AS NUMERIC))
          FROM message_ownership
          WHERE agent_id = users.id
            AND UPPER(currency) = 'USD'
            AND agent_payout IS NOT NULL
            AND agent_payout <> '0.00'
            AND agent_payout <> '0'
        ), 0),
        eur_balance = COALESCE((
          SELECT SUM(CAST(agent_payout AS NUMERIC))
          FROM message_ownership
          WHERE agent_id = users.id
            AND UPPER(currency) = 'EUR'
            AND agent_payout IS NOT NULL
            AND agent_payout <> '0.00'
            AND agent_payout <> '0'
        ), 0),
        gbp_balance = COALESCE((
          SELECT SUM(CAST(agent_payout AS NUMERIC))
          FROM message_ownership
          WHERE agent_id = users.id
            AND UPPER(currency) = 'GBP'
            AND agent_payout IS NOT NULL
            AND agent_payout <> '0.00'
            AND agent_payout <> '0'
        ), 0),
        egp_balance = COALESCE((
          SELECT SUM(CAST(agent_payout AS NUMERIC))
          FROM message_ownership
          WHERE agent_id = users.id
            AND UPPER(currency) = 'EGP'
            AND agent_payout IS NOT NULL
            AND agent_payout <> '0.00'
            AND agent_payout <> '0'
        ), 0)
      WHERE role = 'agent'
    `);
  }
}

export const storage = new DatabaseStorage();
