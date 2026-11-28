"use client";

import Link from "next/link";
import { buildMetrics } from "@/lib/calc";
import { formatDate, formatMonth, parts, relativeDay, spendWhen } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Cashflow } from "@/components/cashflow";
import { Gate, useLedger } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import type { Charge } from "@/lib/calc";
import type { LedgerView } from "@/lib/types";

export default function HomePage() {
  return <Gate>{(data) => <Resumen data={data} />}</Gate>;
}

function Resumen({ data }: { data: LedgerView }) {
  const { openSubscription } = useLedger();
  const metrics = buildMetrics(data, data.today);
  const { year, month } = parts(data.today);
  const monthName = formatMonth(year, month);

  if (data.subscriptions.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">Suscroll</p>
        <h1 className="mt-2 font-serif text-5xl leading-tight">El pergamino está en blanco</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">
          Anota la primera cuota de casa. Suscroll suma lo que se va a cobrar y avisa antes de que llegue.
        </p>
        <Button className="mt-6" onClick={() => openSubscription("create")}>
          Añadir la primera
        </Button>
      </div>
    );
  }

  const maxCategory = metrics.byCategory[0]?.eurCents ?? 1;
  const heroCount = metrics.windowCharges.length;
  const first = metrics.windowCharges[0];

  return (
    <div>
      <PageHeader
        title={monthName}
        description={`Así está el gasto a día ${formatDate(data.today)}. Los avisos saltan con ${data.settings.alertDays} días de margen.`}
      />

      <section className="grid gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-primary/45 bg-hero p-5 text-hero-foreground lg:col-span-2">
          <p className="text-sm text-hero-muted">En los próximos {data.settings.alertDays} días</p>
          <p className="mt-3 font-serif text-4xl leading-tight tabular-nums sm:text-5xl">{formatMoney(metrics.windowEur)}</p>
          <p className="mt-3 text-sm leading-6 text-hero-foreground/75">
            {heroCount === 0
              ? "En ese plazo no hay ningún cargo."
              : heroCount === 1
                ? `${first.name}, ${relativeDay(data.today, first.date).toLowerCase()}.`
                : `${heroCount} cargos. El primero es ${first.name}, ${relativeDay(data.today, first.date).toLowerCase()}.`}
          </p>
        </article>
        <Stat
          label="Hasta fin de mes"
          value={formatMoney(metrics.remainingEur)}
          detail={metrics.remaining.length === 0 ? "De hoy al cierre no queda ningún cargo." : `${metrics.remaining.length} todavía en ${monthName.toLowerCase()}.`}
        />
        <Stat label="Ritmo mensual" value={formatMoney(metrics.monthlyRunRateEur)} detail="Cada cuota, semanal o anual, repartida en un mes." />
      </section>

      <section className="mt-3 grid gap-3 sm:grid-cols-3">
        <Stat label="Cargos de este año" value={formatMoney(metrics.yearEur)} detail={`${metrics.yearCharges.length} movimientos en ${year}.`} />
        <Stat
          label="Activas"
          value={String(metrics.activeCount)}
          detail={`${metrics.pausedCount} en pausa · ${metrics.cancelledCount} ${metrics.cancelledCount === 1 ? "cancelada" : "canceladas"}.`}
        />
        <Stat
          label="Cambio manual"
          value={metrics.foreign ? `1 USD = ${formatRate(data.settings.rates.USD)} €` : "Todo en euros"}
          detail={metrics.foreign ? `1 GBP = ${formatRate(data.settings.rates.GBP)} €. Se cambia en Ajustes.` : "Si entra un cargo en dólares, el cambio se pone en Ajustes."}
        />
      </section>

      <BudgetAndForecast data={data} metrics={metrics} />

      <section className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border bg-card p-5 lg:col-span-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-2xl">Antes del cargo</h2>
            <Link href="/suscripciones?aviso=1" className="text-sm text-primary underline-offset-4 hover:underline">
              Ver todas
            </Link>
          </div>
          {metrics.attention.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Ninguna cuota vence en los próximos {data.settings.alertDays} días.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {metrics.attention.slice(0, 6).map((sub) => {
                const overdue = sub.nextChargeDate < data.today && !sub.autoRenew;
                return (
                  <li key={sub.id}>
                    <button type="button" onClick={() => openSubscription("edit", sub)} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{sub.name}</span>
                        <span className={`block truncate text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                          {overdue ? "La fecha pasó y no se renueva sola. " : ""}
                          {relativeDay(data.today, sub.nextChargeDate)}
                        </span>
                      </span>
                      <span className="shrink-0 font-serif text-lg tabular-nums">{formatMoney(sub.amountCents, sub.currency)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border bg-card p-5 lg:col-span-2">
          <h2 className="font-serif text-2xl">En qué se va</h2>
          <p className="mt-1 text-xs text-muted-foreground">Ritmo mensual por categoría.</p>
          <ul className="mt-4 grid gap-3">
            {metrics.byCategory.map((row) => (
              <li key={row.category.id}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ background: row.category.color }} />
                    {row.category.name}
                  </span>
                  <span className="font-serif">{formatMoney(row.eurCents)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(6, (row.eurCents / maxCategory) * 100)}%`, background: row.category.color }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl">Cargos de {monthName.toLowerCase()}</h2>
          <Link href="/informe" className="text-sm text-primary underline-offset-4 hover:underline">
            Informe
          </Link>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatMoney(metrics.monthEur)} en total.
          {metrics.monthCharges.some((charge) => charge.loose) ? " Incluye lo que se gasta a lo largo del mes, sin un día concreto." : ""}
        </p>
        <ChargeRows
          charges={metrics.monthCharges}
          today={data.today}
          onOpen={(id) => {
            const sub = data.subscriptions.find((item) => item.id === id);
            if (sub) openSubscription("edit", sub);
          }}
        />
      </section>
    </div>
  );
}

function BudgetAndForecast({ data, metrics }: { data: LedgerView; metrics: ReturnType<typeof buildMetrics> }) {
  const { openSubscription } = useLedger();
  const monthBudget = data.settings.monthBudgetCents;
  const yearBudget = data.settings.yearBudgetCents;
  const forecastMax = Math.max(...metrics.forecast.map((month) => month.eurCents), 1);
  const hasDecisions = metrics.trials.length + metrics.notices.length + metrics.priceRises.length > 0;

  return (
    <>
      {monthBudget != null || yearBudget != null ? (
        <section className="mt-4 grid gap-3 sm:grid-cols-2">
          {monthBudget != null ? <BudgetBar label="Presupuesto del mes" spent={metrics.monthEur} budget={monthBudget} /> : null}
          {yearBudget != null ? <BudgetBar label="Presupuesto del año" spent={metrics.yearEur} budget={yearBudget} /> : null}
        </section>
      ) : null}

      <section className="mt-4 rounded-2xl border bg-card p-5">
        <h2 className="font-serif text-2xl">Los próximos 12 meses</h2>
        <p className="mt-1 text-xs text-muted-foreground">Solo lo que ya está anotado.</p>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-12">
          {metrics.forecast.map((month) => (
            <div key={month.key} className="min-w-0">
              <div className="flex h-16 items-end">
                <div className="w-full rounded-t bg-primary" style={{ height: `${Math.max(month.eurCents > 0 ? 8 : 0, (month.eurCents / forecastMax) * 100)}%` }} />
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground capitalize">{month.label}</p>
              <p className="truncate text-xs">{formatMoney(month.eurCents)}</p>
            </div>
          ))}
        </div>
      </section>

      <Cashflow data={data} forecast={metrics.forecast} />

      {metrics.yearlySavingsEur > 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Si esas cuotas pasaran al precio anual que has anotado, el año bajaría {formatMoney(metrics.yearlySavingsEur)}.
        </p>
      ) : null}

      {hasDecisions ? (
        <section className="mt-4 rounded-2xl border bg-card p-5">
          <h2 className="font-serif text-2xl">Para decidir</h2>
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            {metrics.trials.length > 0 ? (
              <DecisionList
                title="Pruebas que se acaban"
                rows={metrics.trials.map((item) => ({
                  id: item.sub.id,
                  title: item.sub.name,
                  detail: `Termina ${relativeDay(data.today, item.date).toLowerCase()}.`,
                  sub: item.sub,
                }))}
                onOpen={openSubscription}
              />
            ) : null}
            {metrics.notices.length > 0 ? (
              <DecisionList
                title="Hay que avisar para no renovar"
                rows={metrics.notices.map((item) => ({
                  id: `${item.sub.id}-aviso`,
                  title: item.sub.name,
                  detail:
                    item.date < data.today
                      ? `La fecha límite era ${relativeDay(data.today, item.date).toLowerCase()}.`
                      : item.date === data.today
                        ? "La fecha límite es hoy."
                        : `Fecha límite ${relativeDay(data.today, item.date).toLowerCase()}.`,
                  sub: item.sub,
                }))}
                onOpen={openSubscription}
              />
            ) : null}
            {metrics.priceRises.length > 0 ? (
              <DecisionList
                title="El precio ha subido"
                rows={metrics.priceRises.map((item) => ({
                  id: `${item.sub.id}-precio`,
                  title: item.sub.name,
                  detail: `${formatMoney(item.fromCents, item.currency)} y ahora ${formatMoney(item.toCents, item.currency)}.`,
                  sub: item.sub,
                }))}
                onOpen={openSubscription}
              />
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="rounded-2xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 font-serif text-3xl leading-tight">{value}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p>
    </article>
  );
}

function BudgetBar({ label, spent, budget }: { label: string; spent: number; budget: number }) {
  const ratio = budget === 0 ? 1 : spent / budget;
  const over = spent > budget;
  return (
    <article className="rounded-2xl border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-serif text-lg">
          {formatMoney(spent)} <span className="text-sm text-muted-foreground">de {formatMoney(budget)}</span>
        </p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${over ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(100, Math.max(4, ratio * 100))}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{over ? `Te pasas ${formatMoney(spent - budget)}.` : `Quedan ${formatMoney(Math.max(0, budget - spent))}.`}</p>
    </article>
  );
}

function DecisionList({
  title,
  rows,
  onOpen,
}: {
  title: string;
  rows: { id: string; title: string; detail: string; sub: LedgerView["subscriptions"][number] }[];
  onOpen: (mode: "edit", sub: LedgerView["subscriptions"][number]) => void;
}) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="mt-2 divide-y">
        {rows.map((row) => (
          <li key={row.id}>
            <button type="button" onClick={() => onOpen("edit", row.sub)} className="w-full py-2 text-left">
              <span className="block text-sm font-medium">{row.title}</span>
              <span className="block text-xs text-muted-foreground">{row.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChargeRows({ charges, today, onOpen }: { charges: Charge[]; today: string; onOpen: (id: string) => void }) {
  if (charges.length === 0) return <p className="mt-4 text-sm text-muted-foreground">Este mes no hay cargos.</p>;
  return (
    <ul className="mt-3 divide-y">
      {charges.slice(0, 8).map((charge) => (
        <li key={`${charge.subscriptionId}-${charge.date}`}>
          <button type="button" onClick={() => onOpen(charge.subscriptionId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{charge.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {spendWhen(today, charge.date, charge.loose)}
                {charge.estimate ? " · media" : ""}
              </span>
            </span>
            <span className="shrink-0 font-serif tabular-nums">{formatMoney(charge.eurCents)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function formatRate(value: number): string {
  return new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(value);
}
