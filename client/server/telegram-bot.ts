// @ts-nocheck
import TelegramBot from "node-telegram-bot-api";
import { storage } from "./storage";
import type { PaymentMethod, User } from "@shared/schema";
import { telegramBotUsers } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

function log(message: string, source = "telegram") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

interface UserSession {
  step: "awaiting_username" | "awaiting_code" | "awaiting_payment" | "awaiting_amount" | "awaiting_confirmation";
  username?: string;
  userId?: string;
  paymentMethodId?: string;
  paymentMethodName?: string;
  paymentMethodCurrency?: string;
  amount?: string;
  currency?: string;
  balances?: { usd: string; egp: string };
  lastActivity?: number;
}

interface AdminRejectionSession {
  requestId: string;
  lastActivity: number;
}

interface ExchangeRates {
  usdToEgp: number;
  lastFetched: number;
}

const SESSION_TIMEOUT = 30 * 60 * 1000;
const RATE_CACHE_TTL = 60 * 60 * 1000;

const userSessions = new Map<number, UserSession>();
const adminRejectionSessions = new Map<number, AdminRejectionSession>();
let botInstance: TelegramBot | null = null;
let isPolling = false;
let cachedRates: ExchangeRates | null = null;
let lastStartupMessageSent: number = 0;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function fetchCBEExchangeRate(): Promise<number> {
  try {
    const platformInfo = await storage.getPlatformInfo();
    if (platformInfo?.customExchangeRate) {
      const customRate = parseFloat(platformInfo.customExchangeRate);
      if (customRate > 0) {
        cachedRates = { usdToEgp: customRate, lastFetched: Date.now() };
        log(`Exchange rate (custom): 1 USD = ${customRate} EGP`, "telegram");
        return customRate;
      }
    }
    cachedRates = null;
  } catch (e) {}

  if (cachedRates && Date.now() - cachedRates.lastFetched < RATE_CACHE_TTL) {
    return cachedRates.usdToEgp;
  }

  try {
    const response = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
    const data = await response.json();
    const rate = data.rates?.EGP || 50.0;
    cachedRates = { usdToEgp: rate, lastFetched: Date.now() };
    log(`Exchange rate fetched: 1 USD = ${rate} EGP`, "telegram");
    return rate;
  } catch (error) {
    console.error("Failed to fetch exchange rate, using fallback:", error);
    return cachedRates?.usdToEgp || 50.0;
  }
}

async function convertBalance(usdBalance: string, egpBalance: string): Promise<{ usd: string; egp: string }> {
  const rate = await fetchCBEExchangeRate();
  const usdAmount = parseFloat(usdBalance) || 0;
  const egpAmount = parseFloat(egpBalance) || 0;
  const totalInUsd = usdAmount + (egpAmount / rate);
  const totalInEgp = (usdAmount * rate) + egpAmount;

  return {
    usd: totalInUsd.toFixed(2),
    egp: totalInEgp.toFixed(2)
  };
}

setInterval(() => {
  const now = Date.now();
  const entries = Array.from(userSessions.entries());
  for (const [chatId, session] of entries) {
    if (session.lastActivity && now - session.lastActivity > SESSION_TIMEOUT) {
      userSessions.delete(chatId);
    }
  }
}, 10 * 60 * 1000);

export async function reinitTelegramBot() {
  return initTelegramBot();
}

function getTimeInUTC(): { hours: number; minutes: number; dayName: string; now: Date } {
  const now = new Date();
  const hours = now.getUTCHours();
  const minutes = now.getUTCMinutes();
  const dayName = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][now.getUTCDay()];
  return { hours, minutes, dayName, now };
}

function isBotWithinSchedule(config: Record<string, unknown>): { active: boolean; nextActiveTime?: Date } {
  if (!config.scheduleEnabled) {
    return { active: true };
  }

  if (!config.scheduleDays || config.scheduleDays.length === 0 || !config.scheduleStartTime || !config.scheduleEndTime) {
    return { active: false };
  }

  const { hours, minutes, dayName, now } = getTimeInUTC();

  const [startH, startM] = config.scheduleStartTime.split(":").map(Number);
  const [endH, endM] = config.scheduleEndTime.split(":").map(Number);

  const currentMinutes = hours * 60 + minutes;
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  const isDayActive = config.scheduleDays.includes(dayName);

  let isTimeActive: boolean;
  if (endMinutes > startMinutes) {
    isTimeActive = currentMinutes >= startMinutes && currentMinutes < endMinutes;
  } else {
    isTimeActive = currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  if (isDayActive && isTimeActive) {
    return { active: true };
  }

  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  let nextActive: Date | undefined;
  for (let d = 0; d <= 7; d++) {
    const checkDate = new Date(now);
    checkDate.setUTCDate(checkDate.getUTCDate() + d);
    const checkDay = dayNames[checkDate.getUTCDay()];

    if (config.scheduleDays.includes(checkDay)) {
      const candidate = new Date(checkDate);
      candidate.setUTCHours(startH, startM, 0, 0);
      if (candidate > now) {
        nextActive = candidate;
        break;
      }
    }
  }

  return { active: false, nextActiveTime: nextActive };
}

function formatCountdown(target: Date): string {
  const now = new Date();
  let diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(diff / 3600);
  diff %= 3600;
  const minutes = Math.floor(diff / 60);
  const seconds = diff % 60;
  return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
}

export async function initTelegramBot() {
  try {
    const config = await storage.getTelegramBotConfig();
    if (!config || !config.isActive || !config.botToken) {
      log("Telegram bot is not configured or disabled", "telegram");
      return;
    }

    if (botInstance && isPolling) {
      try {
        await botInstance.stopPolling();
      } catch (e) {
        log("Bot was not polling", "telegram");
      }
    }

    botInstance = new TelegramBot(config.botToken, { polling: true });
    isPolling = true;
    log(`Telegram bot @${config.botUsername} started`, "telegram");

    fetchCBEExchangeRate().catch(console.error);

    try {
      const allBotUsers = await db.select().from(telegramBotUsers);
      if (allBotUsers.length > 0) {
        const arabicDays: Record<string, string> = {
          sunday: "\u0627\u0644\u0623\u062D\u062F", monday: "\u0627\u0644\u0625\u062B\u0646\u064A\u0646", tuesday: "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621",
          wednesday: "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621", thursday: "\u0627\u0644\u062E\u0645\u064A\u0633", friday: "\u0627\u0644\u062C\u0645\u0639\u0629", saturday: "\u0627\u0644\u0633\u0628\u062A"
        };
        const now = new Date();
        const dayName = now.toLocaleDateString('ar-EG', { weekday: 'long', timeZone: 'UTC' });
        const dateStr = now.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
        const timeStr = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
        const workStart = config.scheduleStartTime || "";
        const workEnd = config.scheduleEndTime || "";
        const workDays = (config.scheduleDays || []).map((d: string) => arabicDays[d.toLowerCase()] || d).join(" - ");
        const startupMsg =
          `\u{1F7E2} \u0627\u0644\u0628\u0648\u062A \u064A\u0639\u0645\u0644 \u0627\u0644\u0622\u0646!\n` +
          `\u{1F4C5} ${dayName}, ${dateStr}\n` +
          `\u{1F550} ${timeStr} (UTC)\n` +
          `\u23F0 \u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0639\u0645\u0644: ${workStart} - ${workEnd} (UTC)\n` +
          `\u{1F4C6} \u0623\u064A\u0627\u0645 \u0627\u0644\u0639\u0645\u0644: ${workDays}`;
        if (Date.now() - lastStartupMessageSent > 60000) {
          for (const user of allBotUsers) {
            try {
              await botInstance!.sendMessage(parseInt(user.chatId), startupMsg);
            } catch (e) { }
          }
          lastStartupMessageSent = Date.now();
        }
      }
    } catch (e) { }

    botInstance.on("polling_error", (error) => {
      console.error("Telegram polling error:", error.message);
    });

    botInstance.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;

      const freshConfig = await storage.getTelegramBotConfig();
      const chatIdStr = chatId.toString();
      const isAdmin = (freshConfig?.adminTelegramId && chatIdStr === freshConfig.adminTelegramId) ||
        (freshConfig?.additionalAdminIds && freshConfig.additionalAdminIds.includes(chatIdStr));

      if (!isAdmin && freshConfig) {
        const schedule = isBotWithinSchedule(freshConfig);
        if (!schedule.active) {
          let inactiveMsg =
            `\u26D4 <b>Bot is currently inactive</b>\n` +
            `\u26D4 <b>\u0627\u0644\u0628\u0648\u062A \u063A\u064A\u0631 \u0646\u0634\u0637 \u062D\u0627\u0644\u064A\u0627\u064B</b>\n\n` +
            `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
            `\u{1F551} <b>Working Hours / \u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0639\u0645\u0644:</b>\n` +
            `${escapeHtml(freshConfig.scheduleStartTime || "")} - ${escapeHtml(freshConfig.scheduleEndTime || "")} (UTC)\n\n`;

          if (schedule.nextActiveTime) {
            const countdown = formatCountdown(schedule.nextActiveTime);
            const nextDay = schedule.nextActiveTime.toLocaleDateString("ar-EG", { weekday: "long" });
            inactiveMsg +=
              `\u23F0 <b>Next available / \u0627\u0644\u0645\u0648\u0639\u062F \u0627\u0644\u0642\u0627\u062F\u0645:</b>\n` +
              `${nextDay} at ${escapeHtml(freshConfig.scheduleStartTime || "")}\n\n` +
              `\u23F3 <b>Countdown / \u0627\u0644\u0639\u062F \u0627\u0644\u062A\u0646\u0627\u0632\u0644\u064A:</b> ${countdown}\n\n`;
          }

          inactiveMsg += `\u{1F4CC} Please try again during working hours.\n\u{1F4CC} \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649 \u0641\u064A \u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0639\u0645\u0644.`;

          await botInstance!.sendMessage(chatId, inactiveMsg, { parse_mode: "HTML" });
          return;
        }
      }

      try {
        const existing = await db.select().from(telegramBotUsers).where(eq(telegramBotUsers.chatId, chatId.toString()));
        if (existing.length === 0) {
          await db.insert(telegramBotUsers).values({
            chatId: chatId.toString(),
            firstName: msg.from?.first_name || null,
            username: msg.from?.username || null,
            isAdmin: isAdmin || false,
          });
        }
      } catch (e) { }

      if (isAdmin) {
        const adminPanelMsg = `\u{1F4F1} \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0627\u0644\u0645\u062F\u064A\u0631\n\u0627\u062E\u062A\u0631 \u0627\u0644\u062E\u064A\u0627\u0631 \u0627\u0644\u0645\u0646\u0627\u0633\u0628:`;
        const adminKeyboard = {
          inline_keyboard: [
            [
              { text: "\u{1F4E2} \u0627\u0644\u0625\u0630\u0627\u0639\u0629", callback_data: "admin_panel_broadcast" },
              { text: "\u{1F465} \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646", callback_data: "admin_panel_users" }
            ],
            [
              { text: "\u{1F4FA} \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0625\u062C\u0628\u0627\u0631\u064A", callback_data: "admin_panel_subscription" },
              { text: "\u{1F527} \u0648\u0636\u0639 \u0627\u0644\u0635\u064A\u0627\u0646\u0629", callback_data: "admin_panel_maintenance" }
            ],
            [
              { text: "\u{1F468}\u200D\u{1F4BC} \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u064A\u0646", callback_data: "admin_panel_moderators" },
              { text: "\u{1F4CA} \u0627\u0644\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A", callback_data: "admin_panel_stats" }
            ],
            [
              { text: "\u{1F517} \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062F\u0639\u0645", callback_data: "admin_panel_support" },
              { text: "\u2699\uFE0F \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644", callback_data: "admin_panel_agent_settings" }
            ],
            [
              { text: "\u21A9\uFE0F \u0631\u062C\u0648\u0639 \u0644\u0644\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629", callback_data: "admin_panel_main_menu" }
            ]
          ]
        };
        await botInstance!.sendMessage(chatId, adminPanelMsg, {
          parse_mode: "HTML",
          reply_markup: adminKeyboard
        });
        return;
      }

      userSessions.set(chatId, { step: "awaiting_username", lastActivity: Date.now() });

      const welcomeMsg =
        `\u{1F44B} <b>Welcome to MSG Panel</b>\n` +
        `\u{1F44B} <b>\u0645\u0631\u062D\u0628\u064B\u0627 \u0628\u0643 \u0641\u064A MSG Panel</b>\n\n` +
        `\u{1F91D} We're happy to serve you!\n` +
        `\u{1F91D} \u064A\u0633\u0639\u062F\u0646\u0627 \u062E\u062F\u0645\u062A\u0643!\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `\u{1F4E7} <b>Username or Email</b>\n` +
        `\u{1F4E7} <b>\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0648 \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A</b>\n` +
        `linked to your account on the platform\n` +
        `\u0627\u0644\u0645\u0631\u062A\u0628\u0637 \u0628\u062D\u0633\u0627\u0628\u0643 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629\n\n` +
        `\u270D\uFE0F Send your details now to continue...\n` +
        `\u270D\uFE0F \u0623\u0631\u0633\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0622\u0646 \u0644\u0644\u0645\u062A\u0627\u0628\u0639\u0629...`;

      await botInstance!.sendMessage(chatId, welcomeMsg, { parse_mode: "HTML" });
    });

    botInstance.on("message", async (msg) => {
      if (msg.text?.startsWith("/")) return;

      const chatId = msg.chat.id;

      const rejectionSession = adminRejectionSessions.get(chatId);
      if (rejectionSession) {
        await handleAdminRejectionReason(chatId, msg.text || "", rejectionSession);
        return;
      }

      const session = userSessions.get(chatId);

      if (!session) {
        await botInstance!.sendMessage(
          chatId,
          `\u26A0\uFE0F Please send /start to begin\n\u26A0\uFE0F \u0645\u0646 \u0641\u0636\u0644\u0643 \u0623\u0631\u0633\u0644 /start \u0644\u0644\u0628\u062F\u0621`
        );
        return;
      }

      await handleUserMessage(chatId, msg.text || "", session, config);
    });

    botInstance.on("callback_query", async (query) => {
      const chatId = query.message?.chat.id;
      if (!chatId) return;
      const data = query.data || "";

      if (data.startsWith("admin_approve_") || data.startsWith("admin_reject_")) {
        await handleAdminCallback(chatId, data);
        await botInstance!.answerCallbackQuery(query.id);
        return;
      }

      if (data === "admin_panel_main_menu") {
        const adminPanelMsg = `\u{1F4F1} \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0627\u0644\u0645\u062F\u064A\u0631\n\u0627\u062E\u062A\u0631 \u0627\u0644\u062E\u064A\u0627\u0631 \u0627\u0644\u0645\u0646\u0627\u0633\u0628:`;
        const adminKeyboard = {
          inline_keyboard: [
            [
              { text: "\u{1F4E2} \u0627\u0644\u0625\u0630\u0627\u0639\u0629", callback_data: "admin_panel_broadcast" },
              { text: "\u{1F465} \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646", callback_data: "admin_panel_users" }
            ],
            [
              { text: "\u{1F4FA} \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0625\u062C\u0628\u0627\u0631\u064A", callback_data: "admin_panel_subscription" },
              { text: "\u{1F527} \u0648\u0636\u0639 \u0627\u0644\u0635\u064A\u0627\u0646\u0629", callback_data: "admin_panel_maintenance" }
            ],
            [
              { text: "\u{1F468}\u200D\u{1F4BC} \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u064A\u0646", callback_data: "admin_panel_moderators" },
              { text: "\u{1F4CA} \u0627\u0644\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A", callback_data: "admin_panel_stats" }
            ],
            [
              { text: "\u{1F517} \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062F\u0639\u0645", callback_data: "admin_panel_support" },
              { text: "\u2699\uFE0F \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644", callback_data: "admin_panel_agent_settings" }
            ],
            [
              { text: "\u21A9\uFE0F \u0631\u062C\u0648\u0639 \u0644\u0644\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629", callback_data: "admin_panel_main_menu" }
            ]
          ]
        };
        await botInstance!.sendMessage(chatId, adminPanelMsg, {
          parse_mode: "HTML",
          reply_markup: adminKeyboard
        });
        await botInstance!.answerCallbackQuery(query.id);
        return;
      }

      if (data.startsWith("admin_panel_")) {
        await botInstance!.sendMessage(chatId, "\u0642\u0631\u064A\u0628\u064B\u0627");
        await botInstance!.answerCallbackQuery(query.id);
        return;
      }

      const session = userSessions.get(chatId);
      if (!session) return;

      await handleCallbackQuery(chatId, query.data || "", session, config);
      await botInstance!.answerCallbackQuery(query.id);
    });

  } catch (error) {
    console.error("Failed to initialize Telegram bot:", error);
  }
}

async function handleUserMessage(
  chatId: number,
  text: string,
  session: UserSession,
  config: Record<string, unknown>
) {
  if (!botInstance) return;

  switch (session.step) {
    case "awaiting_username":
      session.username = text.trim();
      session.step = "awaiting_code";
      session.lastActivity = Date.now();
      userSessions.set(chatId, session);

      const receivedMsg =
        `\u2705 <b>Received Successfully</b>\n` +
        `\u2705 <b>\u062A\u0645 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 \u0628\u0646\u062C\u0627\u062D</b>\n\n` +
        `\u{1F4E7} Account data registered\n` +
        `\u{1F4E7} \u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062D\u0633\u0627\u0628\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `Now, please enter:\n` +
        `\u0627\u0644\u0622\u0646\u060C \u0645\u0646 \u0641\u0636\u0644\u0643 \u0623\u062F\u062E\u0644:\n\n` +
        `\u{1F510} <b>Reference Code</b>\n` +
        `\u{1F510} <b>\u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0645\u0631\u062C\u0639\u064A</b>\n` +
        `To complete verification\n` +
        `\u0644\u0625\u0643\u0645\u0627\u0644 \u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062A\u062D\u0642\u0642\n\n` +
        `\u23F3 Waiting for the code...\n` +
        `\u23F3 \u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u0643\u0648\u062F...`;

      await botInstance.sendMessage(chatId, receivedMsg, { parse_mode: "HTML" });
      break;

    case "awaiting_code":
      const code = text.trim();
      const user = await verifyUserCode(session.username!, code);

      if (!user) {
        const errorMsg =
          `\u274C <b>Verification Failed</b>\n` +
          `\u274C <b>\u0641\u0634\u0644 \u0627\u0644\u062A\u062D\u0642\u0642</b>\n\n` +
          `Please make sure:\n` +
          `\u062A\u0623\u0643\u062F \u0645\u0646:\n\n` +
          `\u2022 Username or email is correct\n` +
          `\u2022 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0648 \u0627\u0644\u0628\u0631\u064A\u062F \u0635\u062D\u064A\u062D\n` +
          `\u2022 Reference code is valid and active\n` +
          `\u2022 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0645\u0631\u062C\u0639\u064A \u0635\u062D\u064A\u062D \u0648\u0645\u0641\u0639\u0644\n\n` +
          `Send /start to try again\n` +
          `\u0623\u0631\u0633\u0644 /start \u0644\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649`;

        await botInstance.sendMessage(chatId, errorMsg, { parse_mode: "HTML" });
        userSessions.delete(chatId);
        return;
      }

      session.userId = user.id;

      const converted = await convertBalance(user.balanceUsd || "0", user.balanceEgp || "0");
      session.balances = {
        usd: converted.usd,
        egp: converted.egp
      };
      session.step = "awaiting_payment";
      session.lastActivity = Date.now();
      userSessions.set(chatId, session);

      const paymentMethods = await storage.getActivePaymentMethods();

      if (paymentMethods.length === 0) {
        const noMethodsMsg =
          `\u274C <b>No payment methods available</b>\n` +
          `\u274C <b>\u0644\u0627 \u062A\u0648\u062C\u062F \u0637\u0631\u0642 \u062F\u0641\u0639 \u0645\u062A\u0627\u062D\u0629</b>\n\n` +
          `Please contact administration.\n` +
          `\u0627\u0644\u0631\u062C\u0627\u0621 \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.`;
        await botInstance.sendMessage(chatId, noMethodsMsg, { parse_mode: "HTML" });
        userSessions.delete(chatId);
        return;
      }

      const rate = await fetchCBEExchangeRate();
      const accountName = escapeHtml(user.username || user.email || "");

      const verifiedMsg =
        `\u{1F389} <b>Verification Successful!</b>\n` +
        `\u{1F389} <b>\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0628\u0646\u062C\u0627\u062D!</b>\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `\u{1F464} <b>Account / \u0627\u0644\u062D\u0633\u0627\u0628:</b> ${accountName}\n\n` +
        `\u{1F4B0} <b>Available Balances / \u0627\u0644\u0623\u0631\u0635\u062F\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629:</b>\n` +
        `\u2022 USD: $${escapeHtml(converted.usd)}\n` +
        `\u2022 EGP: ${escapeHtml(converted.egp)} \u062C.\u0645\n\n` +
        `\u{1F4CA} <b>Current Exchange Rate / \u0633\u0639\u0631 \u0627\u0644\u0635\u0631\u0641 \u0627\u0644\u062D\u0627\u0644\u064A:</b>\n` +
        `1 USD = ${rate.toFixed(2)} EGP\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `\u{1F4CC} <b>Please choose a payment method:</b>\n` +
        `\u{1F4CC} <b>\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0637\u0631\u064A\u0642\u0629 \u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0623\u0645\u0648\u0627\u0644:</b>\n\n` +
        `\u2B07\uFE0F Choose from the options below:\n` +
        `\u2B07\uFE0F \u0627\u062E\u062A\u0631 \u0645\u0646 \u0627\u0644\u062E\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u062A\u0627\u0644\u064A\u0629:`;

      const keyboard = paymentMethods.map((pm: PaymentMethod) => [{
        text: `${pm.icon || "\u{1F4B3}"} ${pm.name} (${pm.currency || "EGP"})`,
        callback_data: `payment_${pm.id}`
      }]);

      await botInstance.sendMessage(chatId, verifiedMsg, {
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: keyboard }
      });
      break;

    case "awaiting_amount":
      const amount = parseFloat(text.trim());
      const currency = session.paymentMethodCurrency || "EGP";

      const minAmountKey = currency === "USD" ? "minAmountUsd" : "minAmountEgp";
      const maxAmountKey = currency === "USD" ? "maxAmountUsd" : "maxAmountEgp";
      const minAmount = parseFloat(config[minAmountKey] || (currency === "USD" ? "20" : "1000"));
      const maxAmount = parseFloat(config[maxAmountKey] || (currency === "USD" ? "1000" : "10000"));

      if (isNaN(amount) || amount < minAmount || amount > maxAmount) {
        const invalidAmountMsg =
          `\u274C <b>Invalid Amount / \u0627\u0644\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D</b>\n\n` +
          `Min / \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649: ${minAmount} ${currency}\n` +
          `Max / \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649: ${maxAmount} ${currency}\n\n` +
          `Please enter the amount again:\n` +
          `\u0623\u062F\u062E\u0644 \u0627\u0644\u0645\u0628\u0644\u063A \u0645\u0631\u0629 \u0623\u062E\u0631\u0649:`;
        await botInstance.sendMessage(chatId, invalidAmountMsg, { parse_mode: "HTML" });
        return;
      }

      const balanceForCurrency = currency === "USD"
        ? parseFloat(session.balances?.usd || "0")
        : parseFloat(session.balances?.egp || "0");

      if (amount > balanceForCurrency) {
        const insufficientMsg =
          `\u274C <b>Insufficient Balance / \u0631\u0635\u064A\u062F\u0643 \u063A\u064A\u0631 \u0643\u0627\u0641\u064A</b>\n\n` +
          `\u{1F4B0} Available / \u0627\u0644\u0645\u062A\u0627\u062D: ${balanceForCurrency.toFixed(2)} ${currency}\n` +
          `\u{1F4CC} Requested / \u0627\u0644\u0645\u0637\u0644\u0648\u0628: ${amount.toFixed(2)} ${currency}\n\n` +
          `Enter a lower amount or send /start to restart\n` +
          `\u0623\u062F\u062E\u0644 \u0645\u0628\u0644\u063A\u064B\u0627 \u0623\u0642\u0644 \u0623\u0648 \u0623\u0631\u0633\u0644 /start \u0644\u0644\u0628\u062F\u0621 \u0645\u0646 \u062C\u062F\u064A\u062F`;
        await botInstance.sendMessage(chatId, insufficientMsg, { parse_mode: "HTML" });
        return;
      }

      session.amount = amount.toString();
      session.currency = currency;
      session.step = "awaiting_confirmation";
      session.lastActivity = Date.now();
      userSessions.set(chatId, session);

      const paymentName = escapeHtml(session.paymentMethodName || "");
      const confirmText =
        `\u{1F4CB} <b>Withdrawal Request Summary</b>\n` +
        `\u{1F4CB} <b>\u0645\u0644\u062E\u0635 \u0637\u0644\u0628 \u0627\u0644\u0633\u062D\u0628</b>\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `\u{1F4B3} <b>Method / \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645:</b> ${paymentName}\n` +
        `\u{1F4B0} <b>Amount / \u0627\u0644\u0645\u0628\u0644\u063A:</b> ${escapeHtml(session.amount)} ${escapeHtml(currency)}\n` +
        `\u{1F4B1} <b>Currency / \u0627\u0644\u0639\u0645\u0644\u0629:</b> ${escapeHtml(currency)}\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `Do you want to confirm?\n` +
        `\u0647\u0644 \u062A\u0631\u064A\u062F \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0637\u0644\u0628\u061F`;

      await botInstance.sendMessage(chatId, confirmText, {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "\u2705 Confirm / \u062A\u0623\u0643\u064A\u062F", callback_data: "confirm_request" },
              { text: "\u274C Cancel / \u0625\u0644\u063A\u0627\u0621", callback_data: "cancel_request" }
            ]
          ]
        }
      });
      break;

    case "awaiting_payment":
      await botInstance.sendMessage(
        chatId,
        `\u26A0\uFE0F Please use the buttons to choose\n\u26A0\uFE0F \u064A\u0631\u062C\u0649 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0623\u0632\u0631\u0627\u0631 \u0644\u0644\u0627\u062E\u062A\u064A\u0627\u0631`
      );
      break;

    case "awaiting_confirmation":
      await botInstance.sendMessage(
        chatId,
        `\u26A0\uFE0F Please use the buttons to confirm or cancel\n\u26A0\uFE0F \u064A\u0631\u062C\u0649 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0623\u0632\u0631\u0627\u0631 \u0644\u062A\u0623\u0643\u064A\u062F \u0623\u0648 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0637\u0644\u0628`
      );
      break;
  }
}

async function handleCallbackQuery(
  chatId: number,
  data: string,
  session: UserSession,
  config: Record<string, unknown>
) {
  if (!botInstance) return;

  if (data.startsWith("payment_")) {
    const paymentMethodId = data.replace("payment_", "");
    const paymentMethods = await storage.getActivePaymentMethods();
    const selectedMethod = paymentMethods.find((pm: PaymentMethod) => pm.id === paymentMethodId);

    if (!selectedMethod) return;

    const currency = selectedMethod.currency || "EGP";
    session.paymentMethodId = paymentMethodId;
    session.paymentMethodName = selectedMethod.name;
    session.paymentMethodCurrency = currency;
    session.currency = currency;
    session.step = "awaiting_amount";
    session.lastActivity = Date.now();
    userSessions.set(chatId, session);

    const minAmountKey = currency === "USD" ? "minAmountUsd" : "minAmountEgp";
    const maxAmountKey = currency === "USD" ? "maxAmountUsd" : "maxAmountEgp";
    const minAmount = config[minAmountKey] || (currency === "USD" ? "20" : "1000");
    const maxAmount = config[maxAmountKey] || (currency === "USD" ? "1000" : "10000");

    const balanceForCurrency = currency === "USD"
      ? session.balances?.usd || "0"
      : session.balances?.egp || "0";

    const methodName = escapeHtml(selectedMethod.name);
    const amountMsg =
      `\u{1F4B3} <b>Method / \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645:</b> ${methodName}\n` +
      `\u{1F4B1} <b>Currency / \u0627\u0644\u0639\u0645\u0644\u0629:</b> ${escapeHtml(currency)}\n` +
      `\u{1F4B0} <b>Available Balance / \u0631\u0635\u064A\u062F\u0643 \u0627\u0644\u0645\u062A\u0627\u062D:</b> ${escapeHtml(balanceForCurrency)} ${escapeHtml(currency)}\n\n` +
      `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
      `\u{1F4CC} <b>Enter the withdrawal amount:</b>\n` +
      `\u{1F4CC} <b>\u0623\u062F\u062E\u0644 \u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0633\u062D\u0628\u0647:</b>\n\n` +
      `Min / \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649: ${escapeHtml(minAmount)} ${escapeHtml(currency)}\n` +
      `Max / \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649: ${escapeHtml(maxAmount)} ${escapeHtml(currency)}`;

    await botInstance.sendMessage(chatId, amountMsg, { parse_mode: "HTML" });
  }

  else if (data === "confirm_request") {
    if (!session.userId || !session.amount || !session.currency || !session.paymentMethodId) {
      await botInstance.sendMessage(
        chatId,
        `\u274C An error occurred. Send /start to restart\n\u274C \u062D\u062F\u062B \u062E\u0637\u0623. \u0623\u0631\u0633\u0644 /start \u0644\u0644\u0628\u062F\u0621 \u0645\u0646 \u062C\u062F\u064A\u062F`
      );
      userSessions.delete(chatId);
      return;
    }

    try {
      const request = await storage.createCreditRequest({
        userId: session.userId,
        amount: session.amount,
        currency: session.currency,
        paymentMethodId: session.paymentMethodId,
        telegramChatId: chatId.toString()
      });

      await storage.regenerateUniqueCode(session.userId);

      const successMessage =
        `\u2705 <b>Withdrawal Request Sent Successfully!</b>\n` +
        `\u2705 <b>\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0627\u0644\u0633\u062D\u0628 \u0628\u0646\u062C\u0627\u062D!</b>\n\n` +
        `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
        `\u{1F4CC} Your request will be reviewed and you will be notified soon.\n` +
        `\u{1F4CC} \u0633\u064A\u062A\u0645 \u0645\u0631\u0627\u062C\u0639\u0629 \u0637\u0644\u0628\u0643 \u0648\u0625\u0639\u0644\u0627\u0645\u0643 \u0628\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0642\u0631\u064A\u0628\u064B\u0627.\n\n` +
        `\u{1F551} <b>Status / \u0627\u0644\u062D\u0627\u0644\u0629:</b> Under Review / \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629\n\n` +
        `\u26A0\uFE0F <b>Note:</b> Your reference code has been changed. Please log in to get the new code.\n` +
        `\u26A0\uFE0F <b>\u0645\u0644\u0627\u062D\u0638\u0629:</b> \u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0645\u0631\u062C\u0639\u064A. \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0644\u062D\u0635\u0648\u0644 \u0639\u0644\u0649 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u062C\u062F\u064A\u062F.`;

      await botInstance.sendMessage(chatId, successMessage, { parse_mode: "HTML" });

      if (config.notificationsEnabled && config.adminTelegramId) {
        const user = await storage.getUser(session.userId);
        const userName = escapeHtml(user?.username || user?.email || "Unknown");
        const pmName = escapeHtml(session.paymentMethodName || "");
        const adminNotification =
          `\u{1F4E5} <b>New Withdrawal Request</b>\n` +
          `\u{1F4E5} <b>\u0637\u0644\u0628 \u0633\u062D\u0628 \u062C\u062F\u064A\u062F</b>\n\n` +
          `\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\n` +
          `\u{1F194} <b>Request ID:</b> ${escapeHtml(String(request.id))}\n` +
          `\u{1F464} <b>Account:</b> ${userName}\n` +
          `\u{1F4B3} <b>Method:</b> ${pmName}\n` +
          `\u{1F4B0} <b>Amount:</b> ${escapeHtml(session.amount)} ${escapeHtml(session.currency)}\n` +
          `\u{1F551} <b>Status:</b> Under Review / \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629`;

        const replyMarkup = {
          inline_keyboard: [
            [
              { text: "\u2705 Approve / \u0645\u0648\u0627\u0641\u0642\u0629", callback_data: `admin_approve_${request.id}` },
              { text: "\u274C Reject / \u0631\u0641\u0636", callback_data: `admin_reject_${request.id}` }
            ]
          ]
        };

        await botInstance.sendMessage(config.adminTelegramId, adminNotification, {
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });

        if (config.additionalAdminIds && config.additionalAdminIds.length > 0) {
          for (const extraAdminId of config.additionalAdminIds) {
            if (extraAdminId && extraAdminId.trim()) {
              try {
                await botInstance!.sendMessage(extraAdminId.trim(), adminNotification, {
                  parse_mode: "HTML",
                  reply_markup: replyMarkup,
                });
              } catch (e) {
                console.error(`Failed to notify additional admin ${extraAdminId}:`, e);
              }
            }
          }
        }
      }

      userSessions.delete(chatId);
    } catch (error) {
      console.error("Error creating credit request:", error);
      await botInstance.sendMessage(
        chatId,
        `\u274C An error occurred while submitting. Please try again later.\n\u274C \u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649 \u0644\u0627\u062D\u0642\u064B\u0627.`
      );
      userSessions.delete(chatId);
    }
  }

  else if (data === "cancel_request") {
    userSessions.delete(chatId);
    await botInstance.sendMessage(
      chatId,
      `\u274C <b>Request Cancelled / \u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0637\u0644\u0628</b>\n\nSend /start to start again\n\u0623\u0631\u0633\u0644 /start \u0644\u0644\u0628\u062F\u0621 \u0645\u0646 \u062C\u062F\u064A\u062F`,
      { parse_mode: "HTML" }
    );
  }
}

async function verifyUserCode(usernameOrEmail: string, code: string): Promise<any | null> {
  try {
    const users = await storage.getUsers();
    const user = users.find((u: User) =>
      (u.username?.toLowerCase() === usernameOrEmail.toLowerCase() ||
       u.email?.toLowerCase() === usernameOrEmail.toLowerCase()) &&
      u.uniqueCode === code
    );

    if (!user) return null;

    const codeGeneratedAt = user.uniqueCodeGeneratedAt ? new Date(user.uniqueCodeGeneratedAt) : null;
    if (codeGeneratedAt) {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      if (codeGeneratedAt < weekAgo) {
        return null;
      }
    }

    return {
      ...user,
      balanceUsd: user.usdBalance,
      balanceEgp: user.egpBalance,
    };
  } catch (error) {
    console.error("Error verifying user code:", error);
    return null;
  }
}

export async function stopTelegramBot() {
  if (botInstance && isPolling) {
    await botInstance.stopPolling();
    isPolling = false;
    botInstance = null;
  }
}

export async function restartTelegramBot() {
  await stopTelegramBot();
  await initTelegramBot();
}

async function handleAdminCallback(chatId: number, data: string) {
  if (!botInstance) return;

  if (data.startsWith("admin_approve_")) {
    const requestId = data.replace("admin_approve_", "");
    try {
      const request = await storage.getCreditRequest(requestId);
      if (!request) {
        await botInstance.sendMessage(chatId, "\u274C Request not found / \u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628");
        return;
      }
      if (request.status !== "pending") {
        const statusText = request.status === "approved" ? "\u2705 Approved" : "\u274C Rejected";
        await botInstance.sendMessage(chatId, `\u26A0\uFE0F This request has been processed.\n\nCurrent Status: ${statusText}`);
        return;
      }

      const updated = await storage.updateCreditRequestStatus(requestId, "approved");

      const approveMsg =
        `\u2705 <b>Request Approved / \u062A\u0645\u062A \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628</b>\n\n` +
        `\u{1F194} <b>Request ID:</b> ${escapeHtml(requestId)}\n` +
        `\u{1F4B0} <b>Amount:</b> ${escapeHtml(updated.amount)} ${escapeHtml(updated.currency)}`;
      await botInstance.sendMessage(chatId, approveMsg, { parse_mode: "HTML" });

      if (updated.telegramChatId) {
        const approvalMessage =
          `\u2705 <b>Withdrawal Approved!</b>\n` +
          `\u2705 <b>\u062A\u0645 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0639\u0644\u0649 \u0637\u0644\u0628 \u0627\u0644\u0633\u062D\u0628!</b>\n\n` +
          `\u{1F4B0} <b>Amount / \u0627\u0644\u0645\u0628\u0644\u063A:</b> ${escapeHtml(updated.amount)} ${escapeHtml(updated.currency)}\n\n` +
          `\u2714\uFE0F Funds withdrawn successfully.\n` +
          `\u2714\uFE0F \u062A\u0645 \u0633\u062D\u0628 \u0627\u0644\u0623\u0645\u0648\u0627\u0644 \u0628\u0646\u062C\u0627\u062D.\n\n` +
          `Thank you for using our service!\n` +
          `\u0634\u0643\u0631\u064B\u0627 \u0644\u062A\u0639\u0627\u0645\u0644\u0643 \u0645\u0639\u0646\u0627!`;
        await botInstance.sendMessage(parseInt(updated.telegramChatId), approvalMessage, { parse_mode: "HTML" });
      }
    } catch (error) {
      console.error("Error approving request:", error);
      await botInstance.sendMessage(chatId, "\u274C Error approving request / \u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629");
    }
  }

  else if (data.startsWith("admin_reject_")) {
    const requestId = data.replace("admin_reject_", "");
    try {
      const request = await storage.getCreditRequest(requestId);
      if (!request) {
        await botInstance.sendMessage(chatId, "\u274C Request not found / \u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628");
        return;
      }
      if (request.status !== "pending") {
        const statusText = request.status === "approved" ? "\u2705 Approved" : "\u274C Rejected";
        await botInstance.sendMessage(chatId, `\u26A0\uFE0F This request has been processed.\n\nCurrent Status: ${statusText}`);
        return;
      }

      adminRejectionSessions.set(chatId, { requestId, lastActivity: Date.now() });
      await botInstance.sendMessage(
        chatId,
        `\u{1F4DD} <b>Rejecting Request ID:</b> ${escapeHtml(requestId)}\n\nPlease write the rejection reason:\n\u0645\u0646 \u0641\u0636\u0644\u0643 \u0627\u0643\u062A\u0628 \u0633\u0628\u0628 \u0627\u0644\u0631\u0641\u0636:`,
        { parse_mode: "HTML" }
      );
    } catch (error) {
      console.error("Error rejecting request:", error);
      await botInstance.sendMessage(chatId, "\u274C Error / \u062D\u062F\u062B \u062E\u0637\u0623");
    }
  }
}

async function handleAdminRejectionReason(chatId: number, reason: string, session: AdminRejectionSession) {
  if (!botInstance) return;

  try {
    const request = await storage.getCreditRequest(session.requestId);
    if (!request) {
      await botInstance.sendMessage(chatId, "\u274C Request not found / \u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628");
      adminRejectionSessions.delete(chatId);
      return;
    }
    if (request.status !== "pending") {
      await botInstance.sendMessage(chatId, "\u26A0\uFE0F This request has been processed / \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u062A\u0645 \u0645\u0639\u0627\u0644\u062C\u062A\u0647 \u0645\u0633\u0628\u0642\u064B\u0627");
      adminRejectionSessions.delete(chatId);
      return;
    }

    const updated = await storage.updateCreditRequestStatus(session.requestId, "rejected");

    const rejectMsg =
      `\u274C <b>Request Rejected / \u062A\u0645 \u0631\u0641\u0636 \u0627\u0644\u0637\u0644\u0628</b>\n\n` +
      `\u{1F194} <b>Request ID:</b> ${escapeHtml(session.requestId)}\n` +
      `\u{1F4B0} <b>Amount:</b> ${escapeHtml(updated.amount)} ${escapeHtml(updated.currency)}\n` +
      `\u{1F4DD} <b>Reason / \u0627\u0644\u0633\u0628\u0628:</b> ${escapeHtml(reason)}`;
    await botInstance.sendMessage(chatId, rejectMsg, { parse_mode: "HTML" });

    if (updated.telegramChatId) {
      const rejectionMessage =
        `\u274C <b>Withdrawal Rejected</b>\n` +
        `\u274C <b>\u062A\u0645 \u0631\u0641\u0636 \u0637\u0644\u0628 \u0627\u0644\u0633\u062D\u0628</b>\n\n` +
        `\u{1F4B0} <b>Amount / \u0627\u0644\u0645\u0628\u0644\u063A:</b> ${escapeHtml(updated.amount)} ${escapeHtml(updated.currency)}\n` +
        `\u{1F4DD} <b>Reason / \u0627\u0644\u0633\u0628\u0628:</b> ${escapeHtml(reason)}\n\n` +
        `For more info, contact administration.\n` +
        `\u0644\u0644\u0645\u0632\u064A\u062F \u0645\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u060C \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.`;
      await botInstance.sendMessage(parseInt(updated.telegramChatId), rejectionMessage, { parse_mode: "HTML" });
    }

    adminRejectionSessions.delete(chatId);
  } catch (error) {
    console.error("Error processing rejection:", error);
    await botInstance.sendMessage(chatId, "\u274C Error processing rejection / \u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0631\u0641\u0636 \u0627\u0644\u0637\u0644\u0628");
    adminRejectionSessions.delete(chatId);
  }
}

export async function sendTelegramNotification(chatId: string, message: string): Promise<boolean> {
  try {
    if (botInstance) {
      await botInstance.sendMessage(parseInt(chatId), message, { parse_mode: "HTML" });
      return true;
    }

    const config = await storage.getTelegramBotConfig();
    if (!config?.botToken || !config?.isActive) {
      log("Telegram bot not configured or disabled, cannot send notification", "telegram");
      return false;
    }
    const tempBot = new TelegramBot(config.botToken, { polling: false });
    await tempBot.sendMessage(parseInt(chatId), message, { parse_mode: "HTML" });
    return true;
  } catch (error) {
    console.error("Error sending Telegram notification:", error);
    return false;
  }
}
