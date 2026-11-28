import { addDays, daysBetween, formatMonth, monthBounds, parts, yearBounds } from "./dates";
import { advanceChargeDate, eurCents, monthlyEquivalentCents, yearlyEquivalentCents } from "./money";
import type { Category, Currency, Cycle, Income, Ledger, Subscription } from "./types";

export type Charge = {
  subscriptionId: string;
  name: string;
  provider: string;
  date: string;
  amountCents: number;
  currency: Currency;
  eurCents: number;
  categoryId: string;
  estimate: boolean;
  pending: boolean;
  loose: boolean;
};

export type DatedSub = { sub: Subscription; date: string };
export type DuplicateGroup = { category: Category; names: string[] };
export type ForecastMonth = { key: string; label: string; eurCents: number; incomeCents: number };
export type PriceRise = { sub: Subscription; fromCents: number; toCents: number; currency: Currency };
export type YearlySaving = { sub: Subscription; eurCents: number };

export type Metrics = {
  windowCharges: Charge[];
  windowEur: number;
  remaining: Charge[];
  remainingEur: number;
  monthCharges: Charge[];
  monthEur: number;
  yearCharges: Charge[];
  yearEur: number;
  monthlyRunRateEur: number;
  activeCount: number;
  pausedCount: number;
  cancelledCount: number;
  overdue: Subscription[];
  upcoming: Subscription[];
  attention: Subscription[];
  byCategory: { category: Category; eurCents: number }[];
  foreign: boolean;
  trials: DatedSub[];
  notices: DatedSub[];
  duplicates: DuplicateGroup[];
  forecast: ForecastMonth[];
  priceRises: PriceRise[];
  yearlySavings: YearlySaving[];
  yearlySavingsEur: number;
};

function chargeFrom(sub: Subscription, date: string, rates: Ledger["settings"]["rates"], today: string, loose = false): Charge {
  return {
    subscriptionId: sub.id,
    name: sub.name,
    provider: sub.provider,
    date,
    amountCents: sub.amountCents,
    currency: sub.currency,
    eurCents: eurCents(sub.amountCents, sub.currency, rates),
    categoryId: sub.categoryId,
    estimate: sub.estimate,
    pending: !loose && sub.status === "active" && !sub.autoRenew && date < today,
    loose,
  };
}

function monthsTouching(start: string, end: string): { start: string; end: string }[] {
  const from = parts(start);
  const to = parts(end);
  const rows: { start: string; end: string }[] = [];
  let year = from.year;
  let month = from.month;
  let guard = 0;
  while ((year < to.year || (year === to.year && month <= to.month)) && guard < 240) {
    rows.push(monthBounds(year, month));
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    guard += 1;
  }
  return rows;
}

function looseMonthCharges(sub: Subscription, start: string, end: string, rates: Ledger["settings"]["rates"], today: string): Charge[] {
  if (start > end) return [];
  return monthsTouching(start, end)
    .filter((month) => month.end >= sub.startedOn)
    .map((month) => chargeFrom(sub, month.start, rates, today, true));
}

export function noticeDeadline(sub: Subscription): string | null {
  if (sub.loose || sub.status !== "active" || !sub.autoRenew || !sub.noticeDays) return null;
  return addDays(sub.nextChargeDate, -sub.noticeDays);
}

export function chargesInRange(sub: Subscription, start: string, end: string, rates: Ledger["settings"]["rates"], today: string): Charge[] {
  if (sub.status !== "active") return [];
  if (sub.loose && sub.cycle === "monthly") return looseMonthCharges(sub, start, end, rates, today);
  if (!sub.autoRenew) {
    if (sub.nextChargeDate >= start && sub.nextChargeDate <= end) {
      return [chargeFrom(sub, sub.nextChargeDate, rates, today)];
    }
    return [];
  }

  return occurrenceDates(sub.nextChargeDate, sub.startedOn, sub.cycle, sub.everyMonths, start, end).map((date) =>
    chargeFrom(sub, date, rates, today),
  );
}

function occurrenceDates(nextDate: string, startedOn: string, cycle: Cycle, everyMonths: number | null, start: string, end: string): string[] {
  let cursor = nextDate;
  let guard = 0;
  while (cursor > start && cursor > startedOn && guard < 800) {
    const previous = advanceChargeDate(cursor, cycle, everyMonths, -1);
    if (previous >= cursor) break;
    cursor = previous;
    guard += 1;
  }

  const dates: string[] = [];
  guard = 0;
  while (cursor <= end && guard < 800) {
    if (cursor >= start && cursor >= startedOn) dates.push(cursor);
    const next = advanceChargeDate(cursor, cycle, everyMonths, 1);
    if (next <= cursor) break;
    cursor = next;
    guard += 1;
  }
  return dates;
}

export function incomeCentsInRange(income: Income, start: string, end: string, rates: Ledger["settings"]["rates"]): number {
  if (income.status !== "active") return 0;
  const hits = occurrenceDates(income.nextDate, income.startedOn, income.cycle, income.everyMonths, start, end);
  return hits.length * eurCents(income.amountCents, income.currency, rates);
}

export function nextPayDate(income: Income, today: string): string {
  let cursor = income.nextDate < income.startedOn ? income.startedOn : income.nextDate;
  let guard = 0;
  while (cursor < today && guard < 800) {
    const next = advanceChargeDate(cursor, income.cycle, income.everyMonths, 1);
    if (next <= cursor) break;
    cursor = next;
    guard += 1;
  }
  return cursor;
}

export function isOverdue(sub: Subscription, today: string): boolean {
  return !sub.loose && sub.status === "active" && !sub.autoRenew && sub.nextChargeDate < today;
}

export function isUpcoming(sub: Subscription, today: string, alertDays: number): boolean {
  if (sub.loose || sub.status !== "active" || isOverdue(sub, today)) return false;
  const days = daysBetween(today, sub.nextChargeDate);
  return days >= 0 && days <= alertDays;
}

function sortCharges(charges: Charge[]): Charge[] {
  return [...charges].sort((a, b) => Number(a.loose) - Number(b.loose) || a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "es"));
}

function sumEur(charges: Charge[]): number {
  return charges.reduce((total, charge) => total + charge.eurCents, 0);
}

export function monthlyEur(sub: Subscription, rates: Ledger["settings"]["rates"]): number {
  return monthlyEquivalentCents(eurCents(sub.amountCents, sub.currency, rates), sub.cycle, sub.everyMonths);
}

function withinLook(today: string, date: string, alertDays: number): boolean {
  const days = daysBetween(today, date);
  return days >= -7 && days <= alertDays;
}

function priceRise(sub: Subscription): PriceRise | null {
  const history = sub.priceHistory;
  if (history.length < 2) return null;
  const previous = history[history.length - 2];
  const last = history[history.length - 1];
  if (last.amountCents <= previous.amountCents || last.currency !== previous.currency) return null;
  return { sub, fromCents: previous.amountCents, toCents: last.amountCents, currency: last.currency };
}

function yearlySaving(sub: Subscription, rates: Ledger["settings"]["rates"]): YearlySaving | null {
  if (sub.status !== "active" || sub.cycle === "yearly" || sub.yearlyOfferCents == null) return null;
  const paying = yearlyEquivalentCents(eurCents(sub.amountCents, sub.currency, rates), sub.cycle, sub.everyMonths);
  const offer = eurCents(sub.yearlyOfferCents, sub.currency, rates);
  if (offer >= paying) return null;
  return { sub, eurCents: paying - offer };
}

function forecastFrom(subs: Subscription[], incomes: Income[], today: string, rates: Ledger["settings"]["rates"]): ForecastMonth[] {
  const { year, month } = parts(today);
  const rows: ForecastMonth[] = [];
  for (let offset = 0; offset < 12; offset += 1) {
    const index = month - 1 + offset;
    const nextYear = year + Math.floor(index / 12);
    const nextMonth = (index % 12) + 1;
    const range = monthBounds(nextYear, nextMonth);
    const total = subs.reduce(
      (sum, sub) => sum + chargesInRange(sub, range.start, range.end, rates, today).reduce((inner, charge) => inner + charge.eurCents, 0),
      0,
    );
    const income = incomes.reduce((sum, item) => sum + incomeCentsInRange(item, range.start, range.end, rates), 0);
    rows.push({
      key: `${nextYear}-${String(nextMonth).padStart(2, "0")}`,
      label: formatMonth(nextYear, nextMonth).replace(` de ${nextYear}`, ""),
      eurCents: total,
      incomeCents: income,
    });
  }
  return rows;
}

export function buildMetrics(ledger: Ledger, today: string): Metrics {
  const { rates, alertDays } = ledger.settings;
  const visible = ledger.subscriptions;
  const { year, month } = parts(today);
  const monthRange = monthBounds(year, month);
  const yearRange = yearBounds(year);
  const active = visible.filter((sub) => sub.status === "active");

  const monthCharges = sortCharges(visible.flatMap((sub) => chargesInRange(sub, monthRange.start, monthRange.end, rates, today)));
  const remaining = monthCharges.filter((charge) => !charge.loose && charge.date >= today);
  const windowCharges = sortCharges(
    visible.flatMap((sub) => chargesInRange(sub, today, addDays(today, alertDays), rates, today)),
  ).filter((charge) => !charge.loose);
  const yearCharges = sortCharges(visible.flatMap((sub) => chargesInRange(sub, yearRange.start, yearRange.end, rates, today)));

  const overdue = visible.filter((sub) => isOverdue(sub, today)).sort((a, b) => a.nextChargeDate.localeCompare(b.nextChargeDate));
  const upcoming = visible
    .filter((sub) => isUpcoming(sub, today, alertDays))
    .sort((a, b) => a.nextChargeDate.localeCompare(b.nextChargeDate));
  const trials = visible
    .filter((sub) => sub.status === "active" && sub.trialEndsOn && withinLook(today, sub.trialEndsOn, alertDays))
    .map((sub) => ({ sub, date: sub.trialEndsOn as string }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const notices = visible
    .map((sub) => ({ sub, date: noticeDeadline(sub) }))
    .filter((item): item is DatedSub => item.date !== null && withinLook(today, item.date, alertDays))
    .sort((a, b) => a.date.localeCompare(b.date));
  const duplicates = ledger.categories
    .map((category) => {
      const names = active.filter((sub) => sub.categoryId === category.id).map((sub) => sub.name);
      return names.length >= 2 ? { category, names } : null;
    })
    .filter((item): item is DuplicateGroup => item !== null);
  const priceRises = active.map(priceRise).filter((item): item is PriceRise => item !== null);
  const yearlySavings = active.map((sub) => yearlySaving(sub, rates)).filter((item): item is YearlySaving => item !== null);
  const byCategory = ledger.categories
    .map((category) => ({
      category,
      eurCents: active.filter((sub) => sub.categoryId === category.id).reduce((total, sub) => total + monthlyEur(sub, rates), 0),
    }))
    .filter((row) => row.eurCents > 0)
    .sort((a, b) => b.eurCents - a.eurCents);

  return {
    windowCharges,
    windowEur: sumEur(windowCharges),
    remaining,
    remainingEur: sumEur(remaining),
    monthCharges,
    monthEur: sumEur(monthCharges),
    yearCharges,
    yearEur: sumEur(yearCharges),
    monthlyRunRateEur: active.reduce((total, sub) => total + monthlyEur(sub, rates), 0),
    activeCount: active.length,
    pausedCount: visible.filter((sub) => sub.status === "paused").length,
    cancelledCount: visible.filter((sub) => sub.status === "cancelled").length,
    overdue,
    upcoming,
    attention: [...overdue, ...upcoming],
    byCategory,
    foreign: active.some((sub) => sub.currency !== "EUR"),
    trials,
    notices,
    duplicates,
    forecast: forecastFrom(visible, ledger.incomes ?? [], today, rates),
    priceRises,
    yearlySavings,
    yearlySavingsEur: yearlySavings.reduce((total, item) => total + item.eurCents, 0),
  };
}
