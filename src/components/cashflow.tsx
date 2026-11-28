"use client";

import { useEffect, useState } from "react";
import { nextPayDate, type ForecastMonth } from "@/lib/calc";
import { formatDate } from "@/lib/dates";
import { cyclePhrase } from "@/lib/labels";
import { centsToInput, formatMoney, parseAmount } from "@/lib/money";
import type { Income, LedgerView } from "@/lib/types";
import { run, useLedger } from "@/components/ledger";
import { IncomeSheet } from "@/components/income-sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

const HORIZONS = [1, 3, 5, 6, 12] as const;

export function Cashflow({ data, forecast }: { data: LedgerView; forecast: ForecastMonth[] }) {
  const { mutate } = useLedger();
  const [horizon, setHorizon] = useState(5);
  const [draft, setDraft] = useState<Income | null | "new">(null);
  const [pendingDelete, setPendingDelete] = useState<Income | null>(null);
  const saved = data.settings.savingsCents;
  const [useSavings, setUseSavings] = useState(saved != null);
  const [savingsInput, setSavingsInput] = useState(saved == null ? "" : centsToInput(saved));

  useEffect(() => {
    setUseSavings(saved != null);
    setSavingsInput(saved == null ? "" : centsToInput(saved));
  }, [saved]);

  const incomes = data.incomes ?? [];
  const savingsCents = useSavings && saved != null ? saved : 0;
  const countingSavings = useSavings && saved != null;
  const rows = forecast.slice(0, horizon).map((month) => {
    return { ...month, gained: month.incomeCents - month.eurCents };
  });
  let carried = savingsCents;
  const scaled = rows.map((month) => {
    carried += month.gained;
    return { ...month, carried };
  });
  const totalGained = rows.reduce((sum, month) => sum + month.gained, 0);

  function saveSavings(enabled: boolean, raw: string) {
    if (!enabled) {
      setUseSavings(false);
      void run(() => mutate("savings.update", { savingsCents: null }), "Ahorro desactivado.");
      return;
    }
    const amount = raw.trim() ? parseAmount(raw) : null;
    if (raw.trim() && amount == null) {
      toast.error("El ahorro no es un importe válido.");
      return;
    }
    if (amount == null) {
      toast.error("Escribe cuánto tienes ahorrado.");
      return;
    }
    setUseSavings(true);
    void run(() => mutate("savings.update", { savingsCents: amount }), "Ahorro guardado.");
  }

  return (
    <section className="mt-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-serif text-2xl">Lo que queda</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            {countingSavings
              ? "Parte del dinero que ya tienes y le suma lo que te queda cada mes (cobros menos suscripciones)."
              : "Cada fila arrastra lo cobrado menos las suscripciones. El ahorro actual es opcional: actívalo abajo si quieres contarlo."}
          </p>
        </div>
        <Button className="w-full shrink-0 sm:w-auto" onClick={() => setDraft("new")}>
          Añadir ingreso
        </Button>
      </div>

      {incomes.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Todavía no hay ingresos. Añade el sueldo, u otro cobro que se repita.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {incomes.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDraft(item)}>
                <span className="block truncate text-sm font-medium">{item.name}</span>
                <span className="block text-xs leading-5 text-muted-foreground">
                  {formatMoney(item.amountCents, item.currency)} {cyclePhrase(item.cycle, item.everyMonths)}
                  {item.status === "paused" ? " · en pausa" : ` · próximo cobro ${formatDate(nextPayDate(item, data.today))}`}
                </span>
              </button>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                <Button variant="outline" size="sm" onClick={() => setDraft(item)}>
                  Editar
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPendingDelete(item)}>
                  Quitar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 rounded-xl border px-3 py-3 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Label htmlFor="use-savings" className="text-sm font-medium">
              Contar con el dinero ahorrado
            </Label>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Opcional. Si lo activas, el acumulado parte de lo que ya tienes.</p>
          </div>
          <Switch
            id="use-savings"
            checked={useSavings}
            onCheckedChange={(checked) => {
              if (!checked) {
                saveSavings(false, "");
                return;
              }
              setUseSavings(true);
            }}
          />
        </div>
        {useSavings ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Label className="mb-1.5 block" htmlFor="savings-amount">
                Ahorro actual
              </Label>
              <Input
                id="savings-amount"
                className="h-9"
                inputMode="decimal"
                value={savingsInput}
                onChange={(event) => setSavingsInput(event.target.value)}
                placeholder="2.500"
              />
            </div>
            <Button type="button" className="shrink-0" onClick={() => saveSavings(true, savingsInput)}>
              Guardar ahorro
            </Button>
          </div>
        ) : null}
        {countingSavings ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground tabular-nums">
            Partes de {formatMoney(saved ?? 0)}. En {horizon === 1 ? "este mes" : `${horizon} meses`} te quedarían{" "}
            <span className="font-medium text-foreground">{formatMoney(savingsCents + totalGained)}</span>
            {totalGained !== 0 ? ` (${totalGained >= 0 ? "+" : ""}${formatMoney(totalGained)} neto)` : null}.
          </p>
        ) : null}
      </div>

      <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {HORIZONS.map((count) => (
          <Button key={count} type="button" size="sm" className="shrink-0" variant={horizon === count ? "default" : "outline"} onClick={() => setHorizon(count)}>
            {count === 1 ? "Este mes" : `${count} meses`}
          </Button>
        ))}
      </div>

      <ul className="mt-4 grid gap-2 sm:hidden">
        {scaled.map((month) => (
          <li key={month.key} className="rounded-xl border px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium capitalize">{month.label}</span>
              <span className={`font-serif text-lg tabular-nums ${month.carried < 0 ? "text-destructive" : ""}`}>{formatMoney(month.carried)}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              Cobras {formatMoney(month.incomeCents)} · Pagas {formatMoney(month.eurCents)} · Neto {formatMoney(month.gained)}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-4 hidden sm:block">
        <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr_1fr] gap-2 border-b pb-2 text-[11px] text-muted-foreground">
          <span>Mes</span>
          <span>Cobras</span>
          <span>Pagas</span>
          <span>Neto</span>
          <span>{countingSavings ? "Ahorro" : "Acumulado"}</span>
        </div>
        <ul>
          {scaled.map((month) => (
            <li key={month.key} className="grid grid-cols-[1.3fr_1fr_1fr_1fr_1fr] gap-2 border-b py-2 text-sm tabular-nums last:border-0">
              <span className="capitalize">{month.label}</span>
              <span>{formatMoney(month.incomeCents)}</span>
              <span>{formatMoney(month.eurCents)}</span>
              <span className={month.gained < 0 ? "text-destructive" : ""}>{formatMoney(month.gained)}</span>
              <span className={month.carried < 0 ? "font-medium text-destructive" : "font-medium"}>{formatMoney(month.carried)}</span>
            </li>
          ))}
        </ul>
      </div>

      <IncomeSheet open={draft !== null} income={draft && draft !== "new" ? draft : null} today={data.today} onClose={() => setDraft(null)} />

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quitar {pendingDelete?.name}</AlertDialogTitle>
            <AlertDialogDescription>Deja de entrar en la cuenta de los meses. Las suscripciones no cambian.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!pendingDelete) return;
                void run(() => mutate("income.delete", { id: pendingDelete.id }), "Ingreso quitado.").then(() => setPendingDelete(null));
              }}
            >
              Quitar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
