import type { Category, Ledger } from "./types";

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-streaming", name: "Streaming", color: "#8c3a2f" },
  { id: "cat-musica", name: "Música", color: "#6b3f69" },
  { id: "cat-telefono", name: "Teléfono e internet", color: "#2f4f6f" },
  { id: "cat-hogar", name: "Hogar", color: "#6b5344" },
  { id: "cat-software", name: "Software", color: "#3f5c45" },
  { id: "cat-prensa", name: "Prensa", color: "#8a5a2b" },
  { id: "cat-salud", name: "Salud", color: "#7a4a4a" },
  { id: "cat-otros", name: "Otros", color: "#57534e" },
];

export function emptyLedger(): Ledger {
  return {
    version: 1,
    settings: {
      alertDays: 30,
      timeZone: "Europe/Madrid",
      rates: { USD: 0.92, GBP: 1.16 },
      monthBudgetCents: null,
      yearBudgetCents: null,
      savingsCents: null,
      profile: { name: "", phone: "", email: "", city: "" },
    },
    categories: DEFAULT_CATEGORIES.map((category) => ({ ...category })),
    subscriptions: [],
    incomes: [],
    events: [],
  };
}
