export const CURRENCIES = ["EUR", "USD", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CYCLES = ["weekly", "biweekly", "monthly", "quarterly", "semiannual", "yearly", "custom"] as const;
export type Cycle = (typeof CYCLES)[number];

export const STATUSES = ["active", "paused", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];

export const TIME_ZONES = ["Europe/Madrid", "Atlantic/Canary", "Europe/Lisbon", "UTC"] as const;
export type TimeZone = (typeof TIME_ZONES)[number];

export const ALERT_DAYS = [7, 15, 30, 45, 60] as const;

export const CATEGORY_COLORS = [
  "#8c3a2f",
  "#6b3f69",
  "#2f4f6f",
  "#6b5344",
  "#3f5c45",
  "#8a5a2b",
  "#7a4a4a",
  "#57534e",
] as const;

export type Profile = {
  name: string;
  phone: string;
  email: string;
  city: string;
};

export type Settings = {
  alertDays: number;
  timeZone: TimeZone;
  rates: { USD: number; GBP: number };
  monthBudgetCents: number | null;
  yearBudgetCents: number | null;
  savingsCents: number | null;
  profile: Profile;
};

export type PricePoint = {
  at: string;
  amountCents: number;
  currency: Currency;
};

export type InvoiceFile = {
  file: string;
  name: string;
};

export type Category = {
  id: string;
  name: string;
  color: string;
};

export type Subscription = {
  id: string;
  name: string;
  provider: string;
  categoryId: string;
  amountCents: number;
  currency: Currency;
  cycle: Cycle;
  nextChargeDate: string;
  startedOn: string;
  paymentMethod: string;
  autoRenew: boolean;
  status: Status;
  url: string;
  notes: string;
  estimate: boolean;
  loose: boolean;
  everyMonths: number | null;
  trialEndsOn: string | null;
  noticeDays: number | null;
  yearlyOfferCents: number | null;
  priceHistory: PricePoint[];
  invoice: InvoiceFile | null;
  cancelledOn: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EventType =
  | "created"
  | "updated"
  | "price_change"
  | "renewed"
  | "cancelled"
  | "paused"
  | "resumed"
  | "deleted"
  | "skipped";

export type LedgerEvent = {
  id: string;
  subscriptionId: string | null;
  type: EventType;
  at: string;
  detail: string;
};

export type IncomeStatus = "active" | "paused";

export type Income = {
  id: string;
  name: string;
  amountCents: number;
  currency: Currency;
  cycle: Cycle;
  everyMonths: number | null;
  nextDate: string;
  startedOn: string;
  status: IncomeStatus;
  createdAt: string;
  updatedAt: string;
};

export type IncomeInput = {
  name: string;
  amountCents: number;
  currency: Currency;
  cycle: Cycle;
  everyMonths: number | null;
  nextDate: string;
  startedOn: string;
  status: IncomeStatus;
};

export type Ledger = {
  version: 1;
  settings: Settings;
  categories: Category[];
  subscriptions: Subscription[];
  incomes: Income[];
  events: LedgerEvent[];
};

export type LedgerView = Ledger & { today: string };

export type SubscriptionInput = {
  name: string;
  provider: string;
  categoryId: string;
  amountCents: number;
  currency: Currency;
  cycle: Cycle;
  nextChargeDate: string;
  startedOn: string;
  paymentMethod: string;
  autoRenew: boolean;
  status: Status;
  url: string;
  notes: string;
  estimate: boolean;
  loose: boolean;
  everyMonths: number | null;
  trialEndsOn: string | null;
  noticeDays: number | null;
  yearlyOfferCents: number | null;
};
