"use client";

import { useState, type ReactNode } from "react";
import { CYCLE_LABEL, CURRENCY_LABEL, cyclePhrase } from "@/lib/labels";
import { centsToInput, formatMoney, parseAmount } from "@/lib/money";
import { CURRENCIES, CYCLES, type Currency, type Cycle, type Income, type IncomeInput, type IncomeStatus } from "@/lib/types";
import { run, useLedger } from "@/components/ledger";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type FormState = {
  name: string;
  amount: string;
  currency: Currency;
  cycle: Cycle;
  everyMonths: string;
  nextDate: string;
  startedOn: string;
  status: IncomeStatus;
};

function blank(today: string): FormState {
  return {
    name: "",
    amount: "",
    currency: "EUR",
    cycle: "monthly",
    everyMonths: "2",
    nextDate: today,
    startedOn: today,
    status: "active",
  };
}

function fromIncome(income: Income): FormState {
  return {
    name: income.name,
    amount: centsToInput(income.amountCents),
    currency: income.currency,
    cycle: income.cycle,
    everyMonths: String(income.everyMonths ?? 2),
    nextDate: income.nextDate,
    startedOn: income.startedOn,
    status: income.status,
  };
}

const sheetClass =
  "top-3! right-3! bottom-auto! left-3! flex h-auto! max-h-[calc(100dvh-1.5rem)] w-auto! max-w-none flex-col gap-0 overflow-y-auto rounded-2xl p-0 sm:left-auto! sm:w-[26rem]! sm:max-w-[26rem]!";

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1">
      <Label className="text-xs" htmlFor={htmlFor}>
        {label}
      </Label>
      {children}
    </div>
  );
}

export function IncomeSheet({
  open,
  income,
  today,
  onClose,
}: {
  open: boolean;
  income: Income | null;
  today: string;
  onClose: () => void;
}) {
  const { mutate } = useLedger();
  const [form, setForm] = useState<FormState | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const key = open ? (income ? `${income.id}:${income.updatedAt}` : "create") : "";

  if (open && key !== loadedKey) {
    setLoadedKey(key);
    setMode(income ? "edit" : "create");
    setForm(income ? fromIncome(income) : blank(today));
    setError("");
  }
  if (!open && loadedKey) setLoadedKey("");

  function set<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => (current ? { ...current, [field]: value } : current));
  }

  if (!form) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
        <SheetContent className={sheetClass} />
      </Sheet>
    );
  }

  const amountCents = parseAmount(form.amount);
  const everyMonths = Number(form.everyMonths);

  function payload(): IncomeInput | null {
    if (amountCents == null) {
      setError("Escribe un importe, por ejemplo 1.800.");
      return null;
    }
    if (!form || !form.name.trim()) {
      setError("Ponle un nombre, por ejemplo Sueldo.");
      return null;
    }
    if (form.cycle === "custom" && (!Number.isInteger(everyMonths) || everyMonths < 1 || everyMonths > 36)) {
      setError("El ciclo a medida tiene que ser entre 1 y 36 meses.");
      return null;
    }
    setError("");
    return {
      name: form.name.trim(),
      amountCents,
      currency: form.currency,
      cycle: form.cycle,
      everyMonths: form.cycle === "custom" ? everyMonths : null,
      nextDate: form.nextDate,
      startedOn: form.startedOn,
      status: form.status,
    };
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className={sheetClass}>
        <SheetHeader className="px-4 pt-4 pr-12 pb-0">
          <SheetTitle className="font-serif text-2xl">{mode === "edit" ? "Editar ingreso" : "Nuevo ingreso"}</SheetTitle>
          <SheetDescription>
            {amountCents != null
              ? `${formatMoney(amountCents, form.currency)} ${cyclePhrase(form.cycle, everyMonths)}.`
              : "Un sueldo u otro dinero que entra con fecha, y se repite."}
          </SheetDescription>
        </SheetHeader>
        <form
          id="income-form"
          className="@container grid gap-3 px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            const input = payload();
            if (!input) return;
            setSaving(true);
            const action = income ? "income.update" : "income.create";
            const body = income ? { id: income.id, ...input } : input;
            void run(() => mutate(action, body), income ? "Ingreso guardado." : "Ingreso añadido.")
              .then((ok) => {
                if (ok) onClose();
              })
              .finally(() => setSaving(false));
          }}
        >
          <div className="grid gap-3 rounded-xl border bg-background/40 p-3">
            <Field label="Nombre" htmlFor="income-name">
              <Input id="income-name" className="h-9" value={form.name} onChange={(event) => set("name", event.target.value)} placeholder="Sueldo" />
            </Field>
            <div className="grid grid-cols-1 gap-3 @min-[22rem]:grid-cols-2">
              <Field label="Importe" htmlFor="income-amount">
                <Input id="income-amount" className="h-9" inputMode="decimal" value={form.amount} onChange={(event) => set("amount", event.target.value)} placeholder="1.800" />
              </Field>
              <Field label="Moneda">
                <Select value={form.currency} onValueChange={(value) => set("currency", value as Currency)}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((currency) => (
                      <SelectItem key={currency} value={currency}>
                        {CURRENCY_LABEL[currency]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-3 @min-[22rem]:grid-cols-2">
              <Field label="Cada cuánto">
                <Select value={form.cycle} onValueChange={(value) => set("cycle", value as Cycle)}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CYCLES.map((cycle) => (
                      <SelectItem key={cycle} value={cycle}>
                        {CYCLE_LABEL[cycle]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Estado">
                <Select value={form.status} onValueChange={(value) => set("status", value as IncomeStatus)}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Activo</SelectItem>
                    <SelectItem value="paused">En pausa</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            {form.cycle === "custom" ? (
              <Field label="Cada cuántos meses" htmlFor="income-every">
                <Input id="income-every" className="h-9" inputMode="numeric" value={form.everyMonths} onChange={(event) => set("everyMonths", event.target.value)} />
              </Field>
            ) : null}
          </div>
          <div className="grid gap-3 rounded-xl border bg-background/40 p-3">
            <div className="grid grid-cols-1 gap-3 @min-[22rem]:grid-cols-2">
              <Field label="Próximo cobro" htmlFor="income-next">
                <Input id="income-next" className="h-9 w-full min-w-0" type="date" value={form.nextDate} onChange={(event) => set("nextDate", event.target.value)} />
              </Field>
              <Field label="Cuenta desde" htmlFor="income-start">
                <Input id="income-start" className="h-9 w-full min-w-0" type="date" value={form.startedOn} onChange={(event) => set("startedOn", event.target.value)} />
              </Field>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">El día del mes en que entra, o el próximo día si es semanal.</p>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <SheetFooter className="mt-0 flex-row p-0">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
