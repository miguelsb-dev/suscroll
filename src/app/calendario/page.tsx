"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { chargesInRange, type Charge } from "@/lib/calc";
import { formatDate, formatDayMonth, formatMonth, monthBounds, monthGrid, parts, relativeDay } from "@/lib/dates";
import { formatEurosShort, formatMoney } from "@/lib/money";
import type { LedgerView } from "@/lib/types";
import { Gate, useLedger } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarioPage() {
  return <Gate>{(data) => <Calendario data={data} />}</Gate>;
}

function Calendario({ data }: { data: LedgerView }) {
  const { openSubscription } = useLedger();
  const initial = parts(data.today);
  const [cursor, setCursor] = useState({ year: initial.year, month: initial.month });
  const [selected, setSelected] = useState<string | null>(data.today);

  const charges = useMemo(() => {
    const range = monthBounds(cursor.year, cursor.month);
    return data.subscriptions
      .flatMap((sub) => chargesInRange(sub, range.start, range.end, data.settings.rates, data.today))
      .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "es"));
  }, [cursor.month, cursor.year, data]);

  const loose = useMemo(() => charges.filter((charge) => charge.loose), [charges]);
  const dated = useMemo(() => charges.filter((charge) => !charge.loose), [charges]);

  const byDay = useMemo(() => {
    const map = new Map<string, Charge[]>();
    for (const charge of dated) {
      const list = map.get(charge.date) ?? [];
      list.push(charge);
      map.set(charge.date, list);
    }
    return map;
  }, [dated]);

  const cells = monthGrid(cursor.year, cursor.month);
  const visible = selected ? (byDay.get(selected) ?? []) : dated;
  const total = charges.reduce((sum, charge) => sum + charge.eurCents, 0);
  const title = formatMonth(cursor.year, cursor.month);

  function shift(delta: number) {
    setCursor((current) => {
      const date = new Date(Date.UTC(current.year, current.month - 1 + delta, 1));
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
    });
    setSelected(null);
  }

  return (
    <div>
      <PageHeader
        title={title}
        description={
          loose.length > 0
            ? `${formatMoney(total)} en este mes. ${loose.length === 1 ? "Uno" : loose.length} sin un día fijo. Pulsa un día para ver los que sí lo tienen.`
            : `${formatMoney(total)} en cargos de este mes. Pulsa un día para ver solo esos.`
        }
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Mes anterior">
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setCursor({ year: initial.year, month: initial.month });
                setSelected(data.today);
              }}
            >
              Hoy
            </Button>
            <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Mes siguiente">
              <ChevronRight />
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <div className="rounded-2xl border bg-card p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((iso, index) => {
              if (!iso) return <div key={`empty-${index}`} />;
              const dayCharges = byDay.get(iso) ?? [];
              const dayTotal = dayCharges.reduce((sum, charge) => sum + charge.eurCents, 0);
              const isToday = iso === data.today;
              const isSelected = iso === selected;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelected(iso === selected ? null : iso)}
                  className={`min-h-14 overflow-hidden rounded-xl border p-1 text-left sm:min-h-20 sm:p-1.5 ${
                    isSelected ? "border-primary bg-primary/10" : isToday ? "border-primary/50" : "border-transparent bg-muted/40"
                  }`}
                >
                  <div className="text-xs">{Number(iso.slice(-2))}</div>
                  {dayTotal > 0 ? (
                    <>
                      <span className="mt-1 block size-1.5 rounded-full bg-primary sm:hidden" />
                      <div className="mt-1 hidden truncate font-serif text-[11px] leading-tight sm:block sm:text-xs">{formatEurosShort(dayTotal)}</div>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="font-serif text-2xl">{selected ? formatDayMonth(selected) : `Todo ${title.toLowerCase()}`}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{selected ? relativeDay(data.today, selected) : `${dated.length} con fecha`}</p>
          {visible.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{selected ? "Este día no hay cargos." : "Este mes no hay cargos con fecha."}</p>
          ) : (
            <ul className="mt-4 divide-y">
              {visible.map((charge) => (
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
                      <span className="block truncate text-xs text-muted-foreground">{formatDate(charge.date)}</span>
                    </span>
                    <span className="shrink-0 font-serif tabular-nums">{formatMoney(charge.eurCents)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {loose.length > 0 ? (
            <div className="mt-6 border-t pt-4">
              <h3 className="font-serif text-xl">Sin día fijo</h3>
              <p className="mt-1 text-xs text-muted-foreground">Entran en el mes, no en un día del calendario.</p>
              <ul className="mt-3 divide-y">
                {loose.map((charge) => (
                  <li key={`${charge.subscriptionId}-mes`}>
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
                        <span className="block truncate text-xs text-muted-foreground">A lo largo del mes</span>
                      </span>
                      <span className="shrink-0 font-serif tabular-nums">{formatMoney(charge.eurCents)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
