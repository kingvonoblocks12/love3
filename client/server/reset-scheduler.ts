import { storage } from "./storage";

let schedulerTimer: NodeJS.Timeout | null = null;

async function checkAndReset() {
  try {
    const settings = await storage.getTimeSettings();
    const now = new Date();
    const currentHour = now.getUTCHours();
    const currentMinute = now.getUTCMinutes();
    const todayDateStr = now.toISOString().slice(0, 10);

    for (const setting of settings) {
      if (!setting.isEnabled) continue;
      if (setting.resetHour !== currentHour || setting.resetMinute !== currentMinute) continue;

      if (setting.lastResetAt) {
        const lastResetDateStr = new Date(setting.lastResetAt).toISOString().slice(0, 10);
        if (lastResetDateStr === todayDateStr) continue;
      }

      await storage.updateTimeSettingLastReset(setting.counterType);
      console.log(`[reset-scheduler] Reset counter "${setting.counterType}" at ${currentHour}:${String(currentMinute).padStart(2, '0')} (UTC)`);
    }
  } catch (err) {
    console.error("[reset-scheduler] Error:", err);
  }
}

export function initResetScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }
  schedulerTimer = setInterval(checkAndReset, 60 * 1000);
  checkAndReset();
  console.log("[reset-scheduler] Initialized reset scheduler");
}

export function stopResetScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
