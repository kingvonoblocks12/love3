import { storage } from "./storage";

let cachedRate: { rate: number; fetchedAt: number } | null = null;
const CACHE_DURATION = 60 * 60 * 1000;
const FALLBACK_RATE = 50.0;

export async function getUsdToEgpRate(): Promise<number> {
  try {
    const platformInfo = await storage.getPlatformInfo();
    if (platformInfo?.customExchangeRate) {
      const customRate = parseFloat(platformInfo.customExchangeRate);
      if (customRate > 0) {
        return customRate;
      }
    }
  } catch (e) {}

  if (cachedRate && (Date.now() - cachedRate.fetchedAt) < CACHE_DURATION) {
    return cachedRate.rate;
  }

  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD");
    if (response.ok) {
      const data = await response.json();
      if (data?.rates?.EGP) {
        cachedRate = { rate: data.rates.EGP, fetchedAt: Date.now() };
        console.log(`[exchange] USD/EGP rate updated: ${cachedRate.rate}`);
        return cachedRate.rate;
      }
    }
  } catch (e) {
  }

  try {
    const response2 = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
    if (response2.ok) {
      const data2 = await response2.json();
      if (data2?.rates?.EGP) {
        cachedRate = { rate: data2.rates.EGP, fetchedAt: Date.now() };
        console.log(`[exchange] USD/EGP rate updated (fallback): ${cachedRate.rate}`);
        return cachedRate.rate;
      }
    }
  } catch (e) {
  }

  if (cachedRate) return cachedRate.rate;
  return FALLBACK_RATE;
}

export function convertUsdToEgp(usd: number, rate: number): number {
  return Math.round(usd * rate * 100) / 100;
}

export function convertEgpToUsd(egp: number, rate: number): number {
  if (rate === 0) return 0;
  return Math.round((egp / rate) * 100) / 100;
}
