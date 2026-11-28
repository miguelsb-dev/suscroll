import { addDays, addMonths } from "./dates";
import type { Currency, Cycle } from "./types";

export const CYCLE_MONTHS = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
} as const;

export function cycleMonths(cycle: Cycle, everyMonths: number | null): number | null {
  if (cycle === "weekly" || cycle === "biweekly") return null;
  if (cycle === "custom") return Math.min(36, Math.max(1, everyMonths ?? 1));
  return CYCLE_MONTHS[cycle];
}

export function advanceChargeDate(date: string, cycle: Cycle, everyMonths: number | null, steps = 1): string {
  const direction = steps < 0 ? -1 : 1;
  let cursor = date;
  for (let index = 0; index < Math.abs(steps); index += 1) {
    if (cycle === "weekly") cursor = addDays(cursor, 7 * direction);
    else if (cycle === "biweekly") cursor = addDays(cursor, 14 * direction);
    else cursor = addMonths(cursor, (cycleMonths(cycle, everyMonths) ?? 1) * direction);
  }
  return cursor;
}

export function formatMoney(cents: number, currency: Currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatEurosShort(cents: number): string {
  const euros = cents / 100;
  if (Math.abs(euros) >= 1000) {
    return `${new Intl.NumberFormat("es-ES", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(euros)} €`;
  }
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: euros % 1 === 0 ? 0 : 2,
  }).format(euros);
}

export function centsToInput(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function parseAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/€/g, "").replace(/\$/g, "").replace(/£/g, "");
  if (!cleaned) return null;
  let normalized = cleaned;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return null;
  return Math.round(value * 100);
}

export function eurCents(
  amountCents: number,
  currency: Currency,
  rates: { USD: number; GBP: number },
): number {
  if (currency === "EUR") return amountCents;
  const rate = rates[currency];
  if (!rate || rate <= 0) return amountCents;
  return Math.round(amountCents * rate);
}

export function monthlyEquivalentCents(amountCents: number, cycle: Cycle, everyMonths: number | null = null): number {
  if (cycle === "weekly") return Math.round((amountCents * 52) / 12);
  if (cycle === "biweekly") return Math.round((amountCents * 26) / 12);
  return Math.round(amountCents / (cycleMonths(cycle, everyMonths) ?? 1));
}

export function yearlyEquivalentCents(amountCents: number, cycle: Cycle, everyMonths: number | null = null): number {
  if (cycle === "weekly") return amountCents * 52;
  if (cycle === "biweekly") return amountCents * 26;
  const months = cycleMonths(cycle, everyMonths) ?? 1;
  return Math.round(amountCents * (12 / months));
}
