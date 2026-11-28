import fs from "fs";
import path from "path";
import { connection } from "next/server";
import { isIsoDate, todayISO } from "./dates";
import { cyclePhrase } from "./labels";
import { advanceChargeDate, formatMoney } from "./money";
import { emptyLedger } from "./seed";
import {
  ALERT_DAYS,
  CURRENCIES,
  CYCLES,
  STATUSES,
  TIME_ZONES,
  type Category,
  type Currency,
  type Cycle,
  type Income,
  type IncomeInput,
  type InvoiceFile,
  type Ledger,
  type LedgerEvent,
  type LedgerView,
  type PricePoint,
  type Status,
  type Subscription,
  type SubscriptionInput,
  type TimeZone,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "suscroll.json");
const INVOICE_DIR = path.join(DATA_DIR, "invoices");
const INVOICE_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

export class LedgerError extends Error {}

let chain: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => T): Promise<T> {
  const run = chain.then(task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function write(db: Ledger) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function isTimeZone(value: string): value is TimeZone {
  return (TIME_ZONES as readonly string[]).includes(value);
}

function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}

function isCycle(value: string): value is Cycle {
  return (CYCLES as readonly string[]).includes(value);
}

function isStatus(value: string): value is Status {
  return (STATUSES as readonly string[]).includes(value);
}

function optionalCents(value: unknown): number | null {
  if (value == null || value === "") return null;
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < 0 || amount > 100_000_000) return null;
  return amount;
}

function normalize(parsed: unknown): Ledger {
  const root = asRecord(parsed);
  if (!root) throw new LedgerError("El archivo de datos no tiene el formato de Suscroll.");
  if (root.product === "arkaiu-susward") {
    throw new LedgerError("Esa copia es de Arkaiu Susward, la de empresa. Suscroll guarda la suya aparte.");
  }
  const source = asRecord(root.ledger) ?? root;
  if (!Array.isArray(source.subscriptions) || !Array.isArray(source.categories)) {
    throw new LedgerError("El archivo de datos no tiene el formato de Suscroll.");
  }

  const blank = emptyLedger();
  const settings = asRecord(source.settings) ?? {};
  const zone = text(settings.timeZone, 40);
  const alertDays = Number(settings.alertDays);
  const rates = asRecord(settings.rates) ?? {};
  const usd = Number(rates.USD);
  const gbp = Number(rates.GBP);

  const ledger: Ledger = {
    version: 1,
    settings: {
      alertDays: (ALERT_DAYS as readonly number[]).includes(alertDays) ? alertDays : 30,
      timeZone: isTimeZone(zone) ? zone : "Europe/Madrid",
      rates: {
        USD: usd >= 0.01 && usd <= 10 ? Math.round(usd * 10000) / 10000 : blank.settings.rates.USD,
        GBP: gbp >= 0.01 && gbp <= 10 ? Math.round(gbp * 10000) / 10000 : blank.settings.rates.GBP,
      },
      monthBudgetCents: optionalCents(settings.monthBudgetCents),
      yearBudgetCents: optionalCents(settings.yearBudgetCents),
      savingsCents: optionalCents(settings.savingsCents),
      profile: normalizeProfile(settings.profile),
    },
    categories: source.categories.map(normalizeCategory).filter((item): item is Category => item !== null),
    subscriptions: source.subscriptions.map(normalizeSubscription).filter((item): item is Subscription => item !== null),
    incomes: (Array.isArray(source.incomes) ? source.incomes : []).map(normalizeIncome).filter((item): item is Income => item !== null),
    events: (Array.isArray(source.events) ? source.events : [])
      .map(normalizeEvent)
      .filter((item): item is LedgerEvent => item !== null)
      .slice(0, 400),
  };

  if (ledger.categories.length === 0) ledger.categories = blank.categories;
  return ledger;
}

function normalizeProfile(value: unknown): Ledger["settings"]["profile"] {
  const record = asRecord(value) ?? {};
  return {
    name: text(record.name, 80),
    phone: text(record.phone, 40),
    email: text(record.email, 120),
    city: text(record.city, 80),
  };
}

function normalizeIncome(value: unknown): Income | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = text(record.id, 40);
  const name = text(record.name, 80);
  const currency = text(record.currency, 3);
  const cycle = text(record.cycle, 20);
  const status = text(record.status, 20);
  const nextDate = text(record.nextDate, 10);
  const startedOn = text(record.startedOn, 10);
  const amountCents = Number(record.amountCents);
  if (!id || !name || !isCurrency(currency) || !isCycle(cycle)) return null;
  if (status !== "active" && status !== "paused") return null;
  if (!isIsoDate(nextDate) || !isIsoDate(startedOn)) return null;
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 100_000_000) return null;
  const everyRaw = Number(record.everyMonths);
  return {
    id,
    name,
    amountCents,
    currency,
    cycle,
    everyMonths: cycle === "custom" && Number.isInteger(everyRaw) && everyRaw >= 1 && everyRaw <= 36 ? everyRaw : null,
    nextDate,
    startedOn,
    status,
    createdAt: text(record.createdAt, 40) || new Date().toISOString(),
    updatedAt: text(record.updatedAt, 40) || new Date().toISOString(),
  };
}

function normalizeCategory(value: unknown): Category | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = text(record.id, 40);
  const name = text(record.name, 40);
  const color = text(record.color, 7);
  if (!id || !name || !/^#[0-9a-fA-F]{6}$/.test(color)) return null;
  return { id, name, color: color.toLowerCase() };
}

function normalizeSubscription(value: unknown): Subscription | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = text(record.id, 40);
  const name = text(record.name, 120);
  const currency = text(record.currency, 3);
  const cycle = text(record.cycle, 20);
  const status = text(record.status, 20);
  const nextChargeDate = text(record.nextChargeDate, 10);
  const startedOn = text(record.startedOn, 10);
  const amountCents = Number(record.amountCents);
  if (!id || !name || !isCurrency(currency) || !isCycle(cycle) || !isStatus(status)) return null;
  if (!isIsoDate(nextChargeDate) || !isIsoDate(startedOn)) return null;
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 100_000_000) return null;
  const cancelledOn = text(record.cancelledOn, 10);
  const everyRaw = Number(record.everyMonths);
  const everyMonths = cycle === "custom" && Number.isInteger(everyRaw) && everyRaw >= 1 && everyRaw <= 36 ? everyRaw : null;
  const noticeRaw = Number(record.noticeDays);
  const noticeDays = Number.isInteger(noticeRaw) && noticeRaw >= 1 && noticeRaw <= 365 ? noticeRaw : null;
  const createdAt = text(record.createdAt, 40) || new Date().toISOString();
  const priceHistory = (Array.isArray(record.priceHistory) ? record.priceHistory : [])
    .map(normalizePrice)
    .filter((item): item is PricePoint => item !== null)
    .slice(-24);
  if (priceHistory.length === 0) priceHistory.push({ at: createdAt, amountCents, currency });
  return {
    id,
    name,
    provider: text(record.provider, 120),
    categoryId: text(record.categoryId, 40),
    amountCents,
    currency,
    cycle,
    nextChargeDate,
    startedOn,
    paymentMethod: text(record.paymentMethod, 80),
    autoRenew: record.autoRenew !== false,
    status,
    url: text(record.url, 300),
    notes: text(record.notes, 2000),
    estimate: record.estimate === true,
    loose: record.loose === true && cycle === "monthly",
    everyMonths,
    trialEndsOn: optionalDate(record.trialEndsOn),
    noticeDays,
    yearlyOfferCents: cycle === "yearly" ? null : optionalCents(record.yearlyOfferCents),
    priceHistory,
    invoice: normalizeInvoice(record.invoice),
    cancelledOn: isIsoDate(cancelledOn) ? cancelledOn : null,
    createdAt,
    updatedAt: text(record.updatedAt, 40) || new Date().toISOString(),
  };
}

function optionalDate(value: unknown): string | null {
  const date = text(value, 10);
  return isIsoDate(date) ? date : null;
}

function normalizePrice(value: unknown): PricePoint | null {
  const record = asRecord(value);
  if (!record) return null;
  const currency = text(record.currency, 3);
  const amountCents = Number(record.amountCents);
  const at = text(record.at, 40);
  if (!isCurrency(currency) || !Number.isInteger(amountCents) || amountCents < 0 || !at) return null;
  return { at, amountCents, currency };
}

function normalizeInvoice(value: unknown): InvoiceFile | null {
  const record = asRecord(value);
  if (!record) return null;
  const file = text(record.file, 80);
  const name = text(record.name, 180);
  if (!name || !/^[\w.-]+\.(pdf|png|jpg|webp)$/.test(file)) return null;
  return { file, name };
}

function normalizeEvent(value: unknown): LedgerEvent | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = text(record.id, 40);
  const detail = text(record.detail, 300);
  const at = text(record.at, 40);
  const type = text(record.type, 20);
  const allowed = ["created", "updated", "price_change", "renewed", "cancelled", "paused", "resumed", "deleted", "skipped"];
  if (!id || !detail || !at || !allowed.includes(type)) return null;
  const subscriptionId = text(record.subscriptionId, 40);
  return {
    id,
    subscriptionId: subscriptionId || null,
    type: type as LedgerEvent["type"],
    at,
    detail,
  };
}

function read(): Ledger {
  try {
    return normalize(JSON.parse(fs.readFileSync(DATA_FILE, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      const created = emptyLedger();
      write(created);
      return created;
    }
    if (error instanceof LedgerError) throw error;
    throw new LedgerError("El archivo de datos está dañado. Restaura una copia en Ajustes o borra data/suscroll.json.");
  }
}

function pushEvent(db: Ledger, event: Omit<LedgerEvent, "id" | "at"> & { at?: string }) {
  db.events.unshift({
    id: crypto.randomUUID(),
    at: event.at ?? new Date().toISOString(),
    subscriptionId: event.subscriptionId,
    type: event.type,
    detail: event.detail,
  });
  db.events = db.events.slice(0, 400);
}

function rollForward(db: Ledger, today: string): boolean {
  let changed = false;
  for (const sub of db.subscriptions) {
    if (sub.loose || sub.status !== "active" || !sub.autoRenew) continue;
    let steps = 0;
    while (sub.nextChargeDate < today && steps < 800) {
      sub.nextChargeDate = advanceChargeDate(sub.nextChargeDate, sub.cycle, sub.everyMonths);
      steps += 1;
    }
    if (steps > 0) {
      changed = true;
      sub.updatedAt = new Date().toISOString();
      pushEvent(db, {
        subscriptionId: sub.id,
        type: "renewed",
        detail:
          steps === 1
            ? `${sub.name} se ha renovado. Próximo cargo el ${sub.nextChargeDate}.`
            : `${sub.name} se ha renovado ${steps} veces. Próximo cargo el ${sub.nextChargeDate}.`,
      });
    }
  }
  return changed;
}

function view(db: Ledger): LedgerView {
  return { ...db, today: todayISO(db.settings.timeZone) };
}

function readReady(): LedgerView {
  const db = read();
  const today = todayISO(db.settings.timeZone);
  if (rollForward(db, today)) write(db);
  return view(db);
}

function parseSubscriptionInput(payload: unknown, db: Ledger): SubscriptionInput {
  const record = asRecord(payload);
  if (!record) throw new LedgerError("Faltan los datos de la suscripción.");
  const name = text(record.name, 120);
  if (!name) throw new LedgerError("El nombre es obligatorio.");
  const categoryId = text(record.categoryId, 40);
  if (!db.categories.some((item) => item.id === categoryId)) throw new LedgerError("Elige una categoría.");
  const currency = text(record.currency, 3);
  const cycle = text(record.cycle, 20);
  const status = text(record.status, 20);
  if (!isCurrency(currency) || !isCycle(cycle) || !isStatus(status)) {
    throw new LedgerError("Revisa la moneda, la periodicidad o el estado.");
  }
  const amountCents = Number(record.amountCents);
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 100_000_000) {
    throw new LedgerError("El importe tiene que ser un número entre 0 y 1.000.000.");
  }
  const nextChargeDate = text(record.nextChargeDate, 10);
  const startedOn = text(record.startedOn, 10);
  if (!isIsoDate(nextChargeDate) || !isIsoDate(startedOn)) throw new LedgerError("Revisa las fechas.");
  const everyRaw = Number(record.everyMonths);
  if (cycle === "custom" && (!Number.isInteger(everyRaw) || everyRaw < 1 || everyRaw > 36)) {
    throw new LedgerError("El ciclo a medida tiene que ser entre 1 y 36 meses.");
  }
  const trialEndsOn = text(record.trialEndsOn, 10);
  if (trialEndsOn && !isIsoDate(trialEndsOn)) throw new LedgerError("Revisa la fecha de fin de prueba.");
  const noticeRaw = record.noticeDays == null || record.noticeDays === "" ? null : Number(record.noticeDays);
  if (noticeRaw !== null && (!Number.isInteger(noticeRaw) || noticeRaw < 1 || noticeRaw > 365)) {
    throw new LedgerError("El preaviso tiene que ser entre 1 y 365 días.");
  }
  const loose = record.loose === true && cycle === "monthly";
  const yearlyOfferCents = cycle === "yearly" ? null : optionalCents(record.yearlyOfferCents);
  if (record.yearlyOfferCents != null && record.yearlyOfferCents !== "" && cycle !== "yearly" && yearlyOfferCents == null) {
    throw new LedgerError("El precio anual tiene que ser un importe válido.");
  }
  const url = text(record.url, 300);
  if (url && !/^https?:\/\/\S+$/i.test(url)) throw new LedgerError("La web tiene que empezar por https://");
  return {
    name,
    provider: text(record.provider, 120),
    categoryId,
    amountCents,
    currency,
    cycle,
    nextChargeDate,
    startedOn,
    paymentMethod: text(record.paymentMethod, 80),
    autoRenew: loose ? true : record.autoRenew !== false,
    status,
    url,
    notes: text(record.notes, 2000),
    estimate: record.estimate === true,
    loose,
    everyMonths: cycle === "custom" ? everyRaw : null,
    trialEndsOn: trialEndsOn || null,
    noticeDays: loose ? null : noticeRaw,
    yearlyOfferCents,
  };
}

function parseIncomeInput(payload: unknown): IncomeInput {
  const record = asRecord(payload);
  if (!record) throw new LedgerError("Faltan los datos del ingreso.");
  const name = text(record.name, 80);
  if (!name) throw new LedgerError("El nombre es obligatorio.");
  const currency = text(record.currency, 3);
  const cycle = text(record.cycle, 20);
  const status = text(record.status, 20);
  if (!isCurrency(currency) || !isCycle(cycle)) throw new LedgerError("Revisa la moneda o cada cuánto entra.");
  if (status !== "active" && status !== "paused") throw new LedgerError("El ingreso está activo o en pausa.");
  const amountCents = Number(record.amountCents);
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 100_000_000) {
    throw new LedgerError("El importe tiene que ser un número entre 0 y 1.000.000.");
  }
  const nextDate = text(record.nextDate, 10);
  const startedOn = text(record.startedOn, 10);
  if (!isIsoDate(nextDate) || !isIsoDate(startedOn)) throw new LedgerError("Revisa las fechas del ingreso.");
  const everyRaw = Number(record.everyMonths);
  if (cycle === "custom" && (!Number.isInteger(everyRaw) || everyRaw < 1 || everyRaw > 36)) {
    throw new LedgerError("El ciclo a medida tiene que ser entre 1 y 36 meses.");
  }
  return {
    name,
    amountCents,
    currency,
    cycle,
    everyMonths: cycle === "custom" ? everyRaw : null,
    nextDate,
    startedOn,
    status,
  };
}

function rememberPrice(sub: Subscription, today: string) {
  const last = sub.priceHistory[sub.priceHistory.length - 1];
  if (last && last.amountCents === sub.amountCents && last.currency === sub.currency) return;
  sub.priceHistory.push({ at: `${today}T12:00:00.000Z`, amountCents: sub.amountCents, currency: sub.currency });
  sub.priceHistory = sub.priceHistory.slice(-24);
}

function invoicePath(file: string): string | null {
  if (!/^[\w.-]+\.(pdf|png|jpg|webp)$/.test(file)) return null;
  const full = path.resolve(INVOICE_DIR, file);
  if (!full.startsWith(path.resolve(INVOICE_DIR) + path.sep)) return null;
  return full;
}

function removeInvoiceFile(invoice: InvoiceFile | null) {
  if (!invoice) return;
  const full = invoicePath(invoice.file);
  if (!full || !fs.existsSync(full)) return;
  fs.unlinkSync(full);
}

function mutate(task: (db: Ledger, today: string) => void): LedgerView {
  const db = read();
  const today = todayISO(db.settings.timeZone);
  rollForward(db, today);
  task(db, today);
  write(db);
  return view(db);
}

function requireId(payload: unknown): { id: string; record: Record<string, unknown> } {
  const record = asRecord(payload);
  if (!record) throw new LedgerError("Faltan los datos.");
  const id = text(record.id, 40);
  if (!id) throw new LedgerError("Falta el identificador.");
  return { id, record };
}

const INVOICE_TYPE: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

export async function readInvoice(id: string): Promise<{ body: Buffer; type: string; name: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return enqueue(() => {
    const db = read();
    const sub = db.subscriptions.find((item) => item.id === id);
    if (!sub?.invoice) return null;
    const full = invoicePath(sub.invoice.file);
    if (!full || !fs.existsSync(full)) return null;
    return {
      body: fs.readFileSync(full),
      type: INVOICE_TYPE[path.extname(full)] ?? "application/octet-stream",
      name: sub.invoice.name,
    };
  });
}

export async function getLedger(): Promise<LedgerView> {
  await connection();
  return enqueue(() => readReady());
}

export function applyAction(action: string, payload: unknown): Promise<LedgerView> {
  return enqueue(() => {
    switch (action) {
      case "subscription.create":
        return mutate((db, today) => {
          const input = parseSubscriptionInput(payload, db);
          const sub: Subscription = {
            ...input,
            id: crypto.randomUUID(),
            priceHistory: [],
            invoice: null,
            cancelledOn: input.status === "cancelled" ? today : null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          rememberPrice(sub, today);
          db.subscriptions.push(sub);
          pushEvent(db, { subscriptionId: sub.id, type: "created", detail: `Se dio de alta ${sub.name}.` });
        });
      case "subscription.update": {
        const { id } = requireId(payload);
        return mutate((db, today) => {
          const sub = db.subscriptions.find((item) => item.id === id);
          if (!sub) throw new LedgerError("Esa suscripción ya no está.");
          const input = parseSubscriptionInput(payload, db);
          const before = formatMoney(sub.amountCents, sub.currency);
          const amountChanged = sub.amountCents !== input.amountCents || sub.currency !== input.currency;
          const priceChanged = amountChanged || sub.cycle !== input.cycle;
          const previousStatus = sub.status;
          Object.assign(sub, input, {
            cancelledOn: input.status === "cancelled" ? sub.cancelledOn ?? today : null,
            updatedAt: new Date().toISOString(),
          });
          if (amountChanged) rememberPrice(sub, today);
          if (priceChanged) {
            pushEvent(db, {
              subscriptionId: sub.id,
              type: "price_change",
              detail: `${sub.name} pasó de ${before} a ${formatMoney(input.amountCents, input.currency)} ${cyclePhrase(input.cycle, input.everyMonths)}.`,
            });
          }
          if (previousStatus !== sub.status) {
            const type = sub.status === "cancelled" ? "cancelled" : sub.status === "paused" ? "paused" : "resumed";
            const detail =
              sub.status === "cancelled"
                ? `${sub.name} se marcó como cancelada.`
                : sub.status === "paused"
                  ? `${sub.name} quedó en pausa.`
                  : `${sub.name} volvió a estar activa.`;
            pushEvent(db, { subscriptionId: sub.id, type, detail });
          } else if (!priceChanged) {
            pushEvent(db, { subscriptionId: sub.id, type: "updated", detail: `Se actualizó ${sub.name}.` });
          }
        });
      }
      case "subscription.delete": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const index = db.subscriptions.findIndex((item) => item.id === id);
          if (index < 0) throw new LedgerError("Esa suscripción ya no está.");
          const [removed] = db.subscriptions.splice(index, 1);
          removeInvoiceFile(removed.invoice);
          pushEvent(db, { subscriptionId: null, type: "deleted", detail: `Se eliminó ${removed.name}.` });
        });
      }
      case "subscription.renew": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const sub = db.subscriptions.find((item) => item.id === id);
          if (!sub) throw new LedgerError("Esa suscripción ya no está.");
          if (sub.status !== "active") throw new LedgerError("Solo se puede pasar el cargo de una suscripción activa.");
          if (sub.loose) throw new LedgerError("Este gasto no tiene un día. Cuenta en el mes entero.");
          sub.nextChargeDate = advanceChargeDate(sub.nextChargeDate, sub.cycle, sub.everyMonths);
          sub.updatedAt = new Date().toISOString();
          pushEvent(db, {
            subscriptionId: sub.id,
            type: "renewed",
            detail: `${sub.name}: el cargo ya se ha hecho. El siguiente es el ${sub.nextChargeDate}.`,
          });
        });
      }
      case "subscription.skip": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const sub = db.subscriptions.find((item) => item.id === id);
          if (!sub) throw new LedgerError("Esa suscripción ya no está.");
          if (sub.status !== "active") throw new LedgerError("Solo se puede saltar el cargo de una suscripción activa.");
          if (sub.loose) throw new LedgerError("Este gasto no tiene un día que saltar. Cuenta en el mes entero.");
          const skipped = sub.nextChargeDate;
          sub.nextChargeDate = advanceChargeDate(sub.nextChargeDate, sub.cycle, sub.everyMonths);
          sub.updatedAt = new Date().toISOString();
          pushEvent(db, {
            subscriptionId: sub.id,
            type: "skipped",
            detail: `${sub.name}: se saltó el cargo del ${skipped}. El siguiente es el ${sub.nextChargeDate}.`,
          });
        });
      }
      case "category.create":
        return mutate((db) => {
          const record = asRecord(payload);
          const name = text(record?.name, 40);
          const color = text(record?.color, 7).toLowerCase();
          if (!name) throw new LedgerError("El nombre es obligatorio.");
          if (!/^#[0-9a-f]{6}$/.test(color)) throw new LedgerError("Elige un color.");
          if (db.categories.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
            throw new LedgerError("Ya hay una categoría con ese nombre.");
          }
          db.categories.push({ id: crypto.randomUUID(), name, color });
        });
      case "category.update": {
        const { id, record } = requireId(payload);
        return mutate((db) => {
          const category = db.categories.find((item) => item.id === id);
          if (!category) throw new LedgerError("Esa categoría ya no existe.");
          const name = text(record.name, 40);
          const color = text(record.color, 7).toLowerCase();
          if (!name) throw new LedgerError("El nombre es obligatorio.");
          if (!/^#[0-9a-f]{6}$/.test(color)) throw new LedgerError("Elige un color.");
          if (db.categories.some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) {
            throw new LedgerError("Ya hay una categoría con ese nombre.");
          }
          category.name = name;
          category.color = color;
        });
      }
      case "category.delete": {
        const { id } = requireId(payload);
        return mutate((db) => {
          if (db.categories.length <= 1) throw new LedgerError("Tiene que quedar al menos una categoría.");
          if (!db.categories.some((item) => item.id === id)) throw new LedgerError("Esa categoría ya no existe.");
          if (db.subscriptions.some((item) => item.categoryId === id)) {
            throw new LedgerError("Hay suscripciones en esta categoría. Cámbialas antes de borrarla.");
          }
          db.categories = db.categories.filter((item) => item.id !== id);
        });
      }
      case "settings.update":
        return mutate((db) => {
          const record = asRecord(payload);
          if (!record) throw new LedgerError("Faltan los ajustes.");
          const monthBudget = record.monthBudgetCents == null || record.monthBudgetCents === "" ? null : optionalCents(record.monthBudgetCents);
          const yearBudget = record.yearBudgetCents == null || record.yearBudgetCents === "" ? null : optionalCents(record.yearBudgetCents);
          if (record.monthBudgetCents != null && record.monthBudgetCents !== "" && monthBudget == null) {
            throw new LedgerError("El presupuesto del mes no es un importe válido.");
          }
          if (record.yearBudgetCents != null && record.yearBudgetCents !== "" && yearBudget == null) {
            throw new LedgerError("El presupuesto del año no es un importe válido.");
          }
          const alertDays = Number(record.alertDays);
          if (!(ALERT_DAYS as readonly number[]).includes(alertDays)) throw new LedgerError("Elige un plazo de aviso.");
          const zone = text(record.timeZone, 40);
          if (!isTimeZone(zone)) throw new LedgerError("Elige una zona horaria.");
          const rates = asRecord(record.rates);
          const usd = Number(rates?.USD);
          const gbp = Number(rates?.GBP);
          if (!(usd >= 0.01 && usd <= 10) || !(gbp >= 0.01 && gbp <= 10)) {
            throw new LedgerError("El cambio tiene que estar entre 0,01 y 10.");
          }
          db.settings.alertDays = alertDays;
          db.settings.timeZone = zone;
          db.settings.rates = { USD: Math.round(usd * 10000) / 10000, GBP: Math.round(gbp * 10000) / 10000 };
          db.settings.monthBudgetCents = monthBudget;
          db.settings.yearBudgetCents = yearBudget;
        });
      case "savings.update":
        return mutate((db) => {
          const record = asRecord(payload);
          if (!record) throw new LedgerError("Falta el ahorro.");
          if (record.savingsCents == null || record.savingsCents === "") {
            db.settings.savingsCents = null;
            return;
          }
          const savings = optionalCents(record.savingsCents);
          if (savings == null) throw new LedgerError("El ahorro no es un importe válido.");
          db.settings.savingsCents = savings;
        });
      case "profile.update":
        return mutate((db) => {
          const record = asRecord(payload);
          if (!record) throw new LedgerError("Faltan los datos del perfil.");
          const profile = normalizeProfile(record);
          if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
            throw new LedgerError("El correo no tiene un formato válido.");
          }
          if (profile.phone && !/^[0-9+\s().-]{6,40}$/.test(profile.phone)) {
            throw new LedgerError("El teléfono solo admite números, espacios y +.");
          }
          db.settings.profile = profile;
        });
      case "invoice.attach": {
        const { id, record } = requireId(payload);
        return mutate((db) => {
          const sub = db.subscriptions.find((item) => item.id === id);
          if (!sub) throw new LedgerError("Esa suscripción ya no está.");
          const ext = INVOICE_MIME[text(record.mime, 40)];
          if (!ext) throw new LedgerError("La factura tiene que ser PDF, PNG, JPG o WebP.");
          const encoded = typeof record.dataBase64 === "string" ? record.dataBase64 : "";
          const bytes = Buffer.from(encoded, "base64");
          if (bytes.length === 0 || bytes.length > 2 * 1024 * 1024) {
            throw new LedgerError("La factura tiene que pesar entre 1 byte y 2 MB.");
          }
          fs.mkdirSync(INVOICE_DIR, { recursive: true });
          const file = `${id}${ext}`;
          if (sub.invoice && sub.invoice.file !== file) removeInvoiceFile(sub.invoice);
          fs.writeFileSync(path.join(INVOICE_DIR, file), bytes);
          sub.invoice = { file, name: text(record.filename, 180) || `factura${ext}` };
          sub.updatedAt = new Date().toISOString();
          pushEvent(db, { subscriptionId: sub.id, type: "updated", detail: `Se adjuntó una factura a ${sub.name}.` });
        });
      }
      case "income.create":
        return mutate((db) => {
          const input = parseIncomeInput(payload);
          const now = new Date().toISOString();
          db.incomes.push({ ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now });
          pushEvent(db, { subscriptionId: null, type: "created", detail: `Se dio de alta el ingreso ${input.name}.` });
        });
      case "income.update": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const income = db.incomes.find((item) => item.id === id);
          if (!income) throw new LedgerError("Ese ingreso ya no está.");
          const input = parseIncomeInput(payload);
          Object.assign(income, input, { updatedAt: new Date().toISOString() });
          pushEvent(db, { subscriptionId: null, type: "updated", detail: `Se actualizó el ingreso ${income.name}.` });
        });
      }
      case "income.delete": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const index = db.incomes.findIndex((item) => item.id === id);
          if (index < 0) throw new LedgerError("Ese ingreso ya no está.");
          const [removed] = db.incomes.splice(index, 1);
          pushEvent(db, { subscriptionId: null, type: "deleted", detail: `Se eliminó el ingreso ${removed.name}.` });
        });
      }
      case "invoice.remove": {
        const { id } = requireId(payload);
        return mutate((db) => {
          const sub = db.subscriptions.find((item) => item.id === id);
          if (!sub) throw new LedgerError("Esa suscripción ya no está.");
          removeInvoiceFile(sub.invoice);
          sub.invoice = null;
          sub.updatedAt = new Date().toISOString();
        });
      }
      case "backup.import":
        return mutate((db) => {
          let incoming: Ledger;
          try {
            incoming = normalize(payload);
          } catch (error) {
            if (error instanceof LedgerError) throw error;
            throw new LedgerError("Ese archivo no es una copia de Suscroll.");
          }
          if (incoming.subscriptions.length === 0) throw new LedgerError("La copia no trae suscripciones.");
          db.settings = incoming.settings;
          db.categories = incoming.categories;
          db.subscriptions = incoming.subscriptions;
          db.incomes = incoming.incomes;
          db.events = incoming.events;
          pushEvent(db, { subscriptionId: null, type: "updated", detail: "Se restauró una copia de seguridad." });
        });
      case "data.reset": {
        const blank = emptyLedger();
        write(blank);
        return view(blank);
      }
      default:
        throw new LedgerError("Esa acción no existe.");
    }
  });
}
