import "dotenv/config";
import { initTelegramBot } from "./telegram-bot";

console.log("[telegram-runner] Starting Telegram bot...");

initTelegramBot().then(() => {
  console.log("[telegram-runner] Telegram bot initialized successfully");
}).catch(err => {
  console.error("[telegram-runner] Failed to initialize Telegram bot:", err);
});

// Keep process alive
setInterval(() => {}, 60000);
