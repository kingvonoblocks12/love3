import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const TIMEZONE = "UTC";

const arMonths = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const enMonths = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function toTZ(date: Date) {
  return new Date(date.toLocaleString("en-US", { timeZone: TIMEZONE }));
}

export function formatDate(value: string | Date | null | undefined, lang: string = "en"): string {
  if (!value) return "-";
  const d = toTZ(new Date(value));
  if (isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const month = lang === "ar" ? arMonths[d.getMonth()] : enMonths[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateTime(value: string | Date | null | undefined, lang: string = "en"): string {
  if (!value) return "-";
  const d = toTZ(new Date(value));
  if (isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const month = lang === "ar" ? arMonths[d.getMonth()] : enMonths[d.getMonth()];
  const year = d.getFullYear();
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  const s = d.getSeconds().toString().padStart(2, "0");
  return `${day} ${month} ${year}, ${h}:${m}:${s} (UTC)`;
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const d = toTZ(new Date(value));
  if (isNaN(d.getTime())) return "-";
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  const s = d.getSeconds().toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}
