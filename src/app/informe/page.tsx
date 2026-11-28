"use client";

import { useMemo, useState } from "react";
import { buildMetrics, chargesInRange } from "@/lib/calc";
import { chargesCsv, datedName, downloadText } from "@/lib/csv";
import { formatDate, formatMonth, monthBounds, parts, spendWhen } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { LedgerView } from "@/lib/types";
import { Gate, useLedger } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export default function InformePage() {
  return <Gate>{(data) => <Informe data={data} />}</Gate>;
}

function Informe({ data }: { data: LedgerView }) {
  const { openSubscription } = useLedger();
  const initial = parts(data.today);
  const [cursor, setCursor] = useState({ year: initial.year, month: initial.month });
  const range = monthBounds(cursor.year, cursor.month);
  const charges = useMemo(
    () =>
      data.subscriptions
        .flatMap((sub) => chargesInRange(sub, range.start, range.end, data.settings.rates, data.today))
        .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "es")),
    [data, range.end, range.start],
  );
  const total = charges.reduce((sum, charge) => sum + charge.eurCents, 0);
  const metrics = buildMetrics(data, data.today);
  const title = formatMonth(cursor.year, cursor.month);

  function shift(delta: number) {
    setCursor((current) => {
      const date = new Date(Date.UTC(current.year, current.month - 1 + delta, 1));
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
    });
  }

  return (
    <div>
      <PageHeader
        title={`Informe de ${title.toLowerCase()}`}
        description={`${formatMoney(total)} en ${charges.length} cargos. Sirve para imprimir o guardar.`}
        action={
          <>
            <Button variant="outline" onClick={() => shift(-1)}>
              Mes anterior
            </Button>
            <Button variant="outline" onClick={() => shift(1)}>
              Mes siguiente
            </Button>
            <Button variant="outline" onClick={() => downloadText(datedName("suscroll-informe", data.today, "csv"), chargesCsv(charges, data), "text/csv;charset=utf-8")}>
              CSV
            </Button>
            <Button onClick={() => window.print()}>Imprimir</Button>
          </>
        }
      />
      <section className="rounded-2xl border bg-card p-5">
        <ProfileLine data={data} />
        <p className="text-sm text-muted-foreground">Ritmo mensual de lo que sigue activo: {formatMoney(metrics.monthlyRunRateEur)}.</p>
        {charges.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Este mes no hay cargos.</p>
        ) : (
          <ul className="mt-4 divide-y">
            {charges.map((charge) => (
              <li key={`${charge.subscriptionId}-${charge.date}`}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 py-3 text-left"
                  onClick={() => {
                    const sub = data.subscriptions.find((item) => item.id === charge.subscriptionId);
                    if (sub) openSubscription("edit", sub);
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{charge.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {charge.loose ? "A lo largo del mes" : `${formatDate(charge.date)} · ${spendWhen(data.today, charge.date, false)}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-serif tabular-nums">{formatMoney(charge.eurCents)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProfileLine({ data }: { data: LedgerView }) {
  const profile = data.settings.profile;
  if (!profile) return null;
  const who = [profile.name, profile.city].filter(Boolean).join(", ");
  const contact = [profile.phone, profile.email].filter(Boolean).join(" · ");
  if (!who && !contact) return null;
  return (
    <p className="mb-3 text-sm">
      {who ? <span className="block font-medium">{who}</span> : null}
      {contact ? <span className="block text-muted-foreground">{contact}</span> : null}
    </p>
  );
}
