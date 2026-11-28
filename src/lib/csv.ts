import type { Charge } from "./calc";
import { monthlyEur } from "./calc";
import { CYCLE_LABEL, STATUS_LABEL } from "./labels";
import { formatMoney } from "./money";
import type { Ledger } from "./types";

function cell(value: string | number): string {
  const text = String(value ?? "");
  if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function table(rows: (string | number)[][]): string {
  return `\uFEFF${rows.map((row) => row.map(cell).join(";")).join("\r\n")}`;
}

function categoryName(ledger: Ledger, id: string): string {
  return ledger.categories.find((item) => item.id === id)?.name ?? "";
}

export function subscriptionsCsv(ledger: Ledger): string {
  const header = [
    "Nombre",
    "Servicio",
    "Categoría",
    "Importe",
    "Moneda",
    "Periodicidad",
    "Equivalente mensual EUR",
    "Próximo cargo",
    "Estado",
    "Renovación automática",
    "Estimación",
    "Cómo lo pagas",
    "Fin de prueba",
    "Días de preaviso",
    "Web",
    "Notas",
  ];
  const rows = ledger.subscriptions.map((sub) => [
    sub.name,
    sub.provider,
    categoryName(ledger, sub.categoryId),
    (sub.amountCents / 100).toFixed(2).replace(".", ","),
    sub.currency,
    sub.cycle === "custom" ? `Cada ${sub.everyMonths ?? 1} meses` : CYCLE_LABEL[sub.cycle],
    (monthlyEur(sub, ledger.settings.rates) / 100).toFixed(2).replace(".", ","),
    sub.loose ? "Sin día fijo" : sub.nextChargeDate,
    STATUS_LABEL[sub.status],
    sub.autoRenew ? "Sí" : "No",
    sub.estimate ? "Sí" : "No",
    sub.paymentMethod,
    sub.trialEndsOn ?? "",
    sub.noticeDays ?? "",
    sub.url,
    sub.notes,
  ]);
  return table([header, ...rows]);
}

export function chargesCsv(charges: Charge[], ledger: Ledger): string {
  const header = ["Fecha", "Suscripción", "Servicio", "Categoría", "Importe", "Moneda", "Euros", "Estimación", "Pendiente", "Sin día fijo"];
  const rows = charges.map((charge) => [
    charge.loose ? "A lo largo del mes" : charge.date,
    charge.name,
    charge.provider,
    categoryName(ledger, charge.categoryId),
    formatMoney(charge.amountCents, charge.currency),
    charge.currency,
    (charge.eurCents / 100).toFixed(2).replace(".", ","),
    charge.estimate ? "Sí" : "No",
    charge.pending ? "Sí" : "No",
    charge.loose ? "Sí" : "No",
  ]);
  return table([header, ...rows]);
}

export function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function datedName(prefix: string, today: string, extension: string): string {
  return `${prefix}-${today}.${extension}`;
}
