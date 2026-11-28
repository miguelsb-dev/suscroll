import type { Cycle, Currency, Status, TimeZone } from "./types";

export const CYCLE_LABEL: Record<Cycle, string> = {
  weekly: "Semanal",
  biweekly: "Quincenal",
  monthly: "Mensual",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  yearly: "Anual",
  custom: "Cada varios meses",
};

export const CYCLE_EACH: Record<Cycle, string> = {
  weekly: "cada semana",
  biweekly: "cada quince días",
  monthly: "cada mes",
  quarterly: "cada trimestre",
  semiannual: "cada semestre",
  yearly: "cada año",
  custom: "cada varios meses",
};

export const STATUS_LABEL: Record<Status, string> = {
  active: "Activa",
  paused: "Pausada",
  cancelled: "Cancelada",
};

export const CURRENCY_LABEL: Record<Currency, string> = {
  EUR: "Euro (EUR)",
  USD: "Dólar (USD)",
  GBP: "Libra (GBP)",
};

export const ZONE_LABEL: Record<TimeZone, string> = {
  "Europe/Madrid": "Península y Baleares",
  "Atlantic/Canary": "Canarias",
  "Europe/Lisbon": "Lisboa",
  UTC: "UTC",
};

export function cyclePhrase(cycle: Cycle, everyMonths?: number | null): string {
  if (cycle === "custom") {
    const count = everyMonths ?? 1;
    return count === 1 ? "cada mes" : `cada ${count} meses`;
  }
  return CYCLE_EACH[cycle];
}
