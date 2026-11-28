"use client";

import { useState } from "react";
import { cyclePhrase } from "@/lib/labels";
import { CYCLE_LABEL, CURRENCY_LABEL, STATUS_LABEL } from "@/lib/labels";
import { advanceChargeDate, centsToInput, eurCents, formatMoney, monthlyEquivalentCents, parseAmount, yearlyEquivalentCents } from "@/lib/money";
import { formatDate, todayISO } from "@/lib/dates";
import { CURRENCIES, CYCLES, STATUSES, type Currency, type Cycle, type Status, type Subscription, type SubscriptionInput } from "@/lib/types";
import { run, useLedger } from "@/components/ledger";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type FormState = {
  name: string;
  provider: string;
  categoryId: string;
  amount: string;
  currency: Currency;
  cycle: Cycle;
  everyMonths: string;
  status: Status;
  nextChargeDate: string;
  startedOn: string;
  trialEndsOn: string;
  noticeDays: string;
  paymentMethod: string;
  yearlyOffer: string;
  url: string;
  notes: string;
  autoRenew: boolean;
  estimate: boolean;
  loose: boolean;
};

function blank(today: string, categoryId: string): FormState {
  return {
    name: "",
    provider: "",
    categoryId,
    amount: "",
    currency: "EUR",
    cycle: "monthly",
    everyMonths: "2",
    status: "active",
    nextChargeDate: today,
    startedOn: today,
    trialEndsOn: "",
    noticeDays: "",
    paymentMethod: "",
    yearlyOffer: "",
    url: "",
    notes: "",
    autoRenew: true,
    estimate: false,
    loose: false,
  };
}

function fromSubscription(sub: Subscription): FormState {
  return {
    name: sub.name,
    provider: sub.provider,
    categoryId: sub.categoryId,
    amount: centsToInput(sub.amountCents),
    currency: sub.currency,
    cycle: sub.cycle,
    everyMonths: String(sub.everyMonths ?? 2),
    status: sub.status,
    nextChargeDate: sub.nextChargeDate,
    startedOn: sub.startedOn,
    trialEndsOn: sub.trialEndsOn ?? "",
    noticeDays: sub.noticeDays == null ? "" : String(sub.noticeDays),
    paymentMethod: sub.paymentMethod,
    yearlyOffer: sub.yearlyOfferCents == null ? "" : centsToInput(sub.yearlyOfferCents),
    url: sub.url,
    notes: sub.notes,
    autoRenew: sub.autoRenew,
    estimate: sub.estimate,
    loose: sub.loose,
  };
}

export function SubscriptionSheet() {
  const { data, draft, closeDraft, mutate } = useLedger();
  const open = draft !== null;
  const editing = draft?.mode === "edit" ? draft.subscription : null;
  const [form, setForm] = useState<FormState | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRenew, setConfirmRenew] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const draftKey = !draft ? "" : draft.mode === "create" ? "create" : `${draft.mode}:${draft.subscription.id}:${draft.subscription.updatedAt}`;

  if (data && draft && loadedKey !== draftKey) {
    const today = data.today || todayISO(data.settings.timeZone);
    const next = draft.mode === "create" ? blank(today, data.categories[0]?.id ?? "") : fromSubscription(draft.subscription);
    if (draft.mode === "duplicate") next.name = `${draft.subscription.name} (copia)`;
    setLoadedKey(draftKey);
    setForm(next);
    setErrors({});
  }
  if (!draft && loadedKey) setLoadedKey("");

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  function close() {
    setConfirmDelete(false);
    setConfirmRenew(false);
    setConfirmSkip(false);
    closeDraft();
  }

  if (!data || !form) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && close()}>
        <SheetContent className="w-full gap-0 overflow-hidden p-0 data-[side=right]:w-full sm:max-w-xl data-[side=right]:sm:max-w-xl" />
      </Sheet>
    );
  }

  const amountCents = parseAmount(form.amount);
  const everyMonths = Number(form.everyMonths);
  const monthly =
    amountCents == null
      ? null
      : monthlyEquivalentCents(eurCents(amountCents, form.currency, data.settings.rates), form.cycle, everyMonths);
  const yearlyOffer = form.yearlyOffer.trim() ? parseAmount(form.yearlyOffer) : null;
  const savingYear =
    amountCents != null && yearlyOffer != null && form.cycle !== "yearly"
      ? yearlyEquivalentCents(eurCents(amountCents, form.currency, data.settings.rates), form.cycle, everyMonths) -
        eurCents(yearlyOffer, form.currency, data.settings.rates)
      : null;

  function payload(): SubscriptionInput | null {
    if (!form) return null;
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = "Ponle un nombre.";
    if (amountCents == null) nextErrors.amount = "Escribe un importe, por ejemplo 9,99.";
    if (form.cycle === "custom" && (!Number.isInteger(everyMonths) || everyMonths < 1 || everyMonths > 36)) {
      nextErrors.everyMonths = "Entre 1 y 36 meses.";
    }
    if (form.url.trim() && !/^https?:\/\/\S+$/i.test(form.url.trim())) nextErrors.url = "Tiene que empezar por https://";
    if (form.yearlyOffer.trim() && yearlyOffer == null) nextErrors.yearlyOffer = "Escribe un importe.";
    const notice = form.loose ? null : form.noticeDays.trim() ? Number(form.noticeDays) : null;
    if (notice !== null && (!Number.isInteger(notice) || notice < 1 || notice > 365)) nextErrors.noticeDays = "Entre 1 y 365.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || amountCents == null) return null;
    return {
      name: form.name.trim(),
      provider: form.provider.trim(),
      categoryId: form.categoryId,
      amountCents,
      currency: form.currency,
      cycle: form.cycle,
      everyMonths: form.cycle === "custom" ? everyMonths : null,
      status: form.status,
      nextChargeDate: form.nextChargeDate,
      startedOn: form.startedOn,
      trialEndsOn: form.trialEndsOn || null,
      noticeDays: notice,
      paymentMethod: form.paymentMethod.trim(),
      yearlyOfferCents: form.cycle === "yearly" ? null : yearlyOffer,
      url: form.url.trim(),
      notes: form.notes.trim(),
      autoRenew: form.loose ? true : form.autoRenew,
      estimate: form.estimate,
      loose: form.loose && form.cycle === "monthly",
    };
  }

  const nextRenewal = editing ? advanceChargeDate(editing.nextChargeDate, editing.cycle, editing.everyMonths) : "";

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => !next && close()}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 data-[side=right]:w-full sm:max-w-xl data-[side=right]:sm:max-w-xl">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="font-serif text-2xl">{editing ? "Editar suscripción" : "Nueva suscripción"}</SheetTitle>
            <SheetDescription>Se guarda en este ordenador.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {amountCents != null ? (
              <p className="mb-4 text-sm text-muted-foreground">
                {formatMoney(amountCents, form.currency)} {form.loose ? "al mes, sin un día fijo" : cyclePhrase(form.cycle, everyMonths)}. En el ritmo mensual entran {formatMoney(monthly ?? 0)}.
                {savingYear != null && savingYear > 0 ? ` El precio anual bajaría ${formatMoney(savingYear)} al año.` : ""}
              </p>
            ) : null}
            <form
              id="subscription-form"
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const input = payload();
                if (!input) return;
                setSaving(true);
                const action = editing ? "subscription.update" : "subscription.create";
                const body = editing ? { id: editing.id, ...input } : input;
                void run(() => mutate(action, body), editing ? "Cambios guardados." : "Suscripción añadida.")
                  .then((ok) => {
                    if (ok) close();
                  })
                  .finally(() => setSaving(false));
              }}
            >
              <Field label="Nombre" error={errors.name} className="sm:col-span-2">
                <Input className="h-9" value={form.name} onChange={(event) => set("name", event.target.value)} />
              </Field>
              <Field label="Servicio">
                <Input className="h-9" value={form.provider} onChange={(event) => set("provider", event.target.value)} placeholder="Netflix, Spotify…" />
              </Field>
              <Field label="Categoría">
                <Select value={form.categoryId} onValueChange={(value) => set("categoryId", value)}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Importe" error={errors.amount}>
                <Input className="h-9" inputMode="decimal" value={form.amount} onChange={(event) => set("amount", event.target.value)} />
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
              <Field label="Periodicidad">
                <Select
                  value={form.cycle}
                  onValueChange={(value) => {
                    const cycle = value as Cycle;
                    setForm((current) => (current ? { ...current, cycle, loose: cycle === "monthly" ? current.loose : false } : current));
                  }}
                >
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
              {form.cycle === "custom" ? (
                <Field label="Cada cuántos meses" error={errors.everyMonths}>
                  <Input className="h-9" inputMode="numeric" value={form.everyMonths} onChange={(event) => set("everyMonths", event.target.value)} />
                </Field>
              ) : null}
              <Field label="Estado">
                <Select value={form.status} onValueChange={(value) => set("status", value as Status)}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {STATUS_LABEL[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-3 sm:col-span-2">
                <div>
                  <p className="text-sm font-medium">Sin un día fijo</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    El importe entra en el mes, aunque no caiga siempre el mismo día. Un sushi al mes, o los cafés del mes.
                  </p>
                </div>
                <Switch
                  checked={form.loose}
                  onCheckedChange={(checked) =>
                    setForm((current) =>
                      current
                        ? { ...current, loose: checked, cycle: checked ? "monthly" : current.cycle, autoRenew: checked ? true : current.autoRenew, noticeDays: checked ? "" : current.noticeDays }
                        : current,
                    )
                  }
                />
              </div>
              {form.loose ? null : (
                <Field label="Próximo cargo">
                  <Input className="h-9" type="date" value={form.nextChargeDate} onChange={(event) => set("nextChargeDate", event.target.value)} />
                </Field>
              )}
              <Field label="De alta desde" hint={form.loose ? "Desde este mes entra en la cuenta." : undefined}>
                <Input className="h-9" type="date" value={form.startedOn} onChange={(event) => set("startedOn", event.target.value)} />
              </Field>
              <Field label="Fin de la prueba" hint="Vacío si ya se paga.">
                <Input className="h-9" type="date" value={form.trialEndsOn} onChange={(event) => set("trialEndsOn", event.target.value)} />
              </Field>
              {form.loose ? null : (
                <Field label="Días de preaviso" error={errors.noticeDays} hint="Vacío si se puede dejar el mismo día.">
                  <Input className="h-9" inputMode="numeric" value={form.noticeDays} onChange={(event) => set("noticeDays", event.target.value)} />
                </Field>
              )}
              <Field label="Cómo lo pagas" className="sm:col-span-2">
                <Input className="h-9" value={form.paymentMethod} onChange={(event) => set("paymentMethod", event.target.value)} placeholder="Visa, PayPal…" />
              </Field>
              {form.cycle !== "yearly" ? (
                <Field label="Precio si se paga al año" error={errors.yearlyOffer} hint="Opcional. Sirve para ver cuánto bajaría el año." className="sm:col-span-2">
                  <Input className="h-9" inputMode="decimal" value={form.yearlyOffer} onChange={(event) => set("yearlyOffer", event.target.value)} />
                </Field>
              ) : null}
              <Field label="Web" error={errors.url} className="sm:col-span-2">
                <Input className="h-9" value={form.url} onChange={(event) => set("url", event.target.value)} />
              </Field>
              {form.loose ? null : (
                <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-3 sm:col-span-2">
                  <div>
                    <p className="text-sm font-medium">Renovación automática</p>
                    <p className="text-xs text-muted-foreground">Si está apagada y pasa la fecha, Suscroll la marca para decidir.</p>
                  </div>
                  <Switch checked={form.autoRenew} onCheckedChange={(checked) => set("autoRenew", checked)} />
                </div>
              )}
              <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-3 sm:col-span-2">
                <div>
                  <p className="text-sm font-medium">El importe es una media</p>
                  <p className="text-xs text-muted-foreground">Para un gasto que cambia de un mes a otro.</p>
                </div>
                <Switch checked={form.estimate} onCheckedChange={(checked) => set("estimate", checked)} />
              </div>
              <Field label="Notas" className="sm:col-span-2">
                <Textarea value={form.notes} onChange={(event) => set("notes", event.target.value)} />
              </Field>
              {editing && editing.priceHistory.length > 1 ? (
                <div className="sm:col-span-2">
                  <p className="text-sm font-medium">Historial de precio</p>
                  <ul className="mt-2 divide-y text-sm">
                    {editing.priceHistory.map((point) => (
                      <li key={`${point.at}-${point.amountCents}`} className="flex justify-between gap-3 py-1.5">
                        <span className="text-muted-foreground">{formatDate(point.at.slice(0, 10))}</span>
                        <span>{formatMoney(point.amountCents, point.currency)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {editing ? <InvoiceBlock id={editing.id} /> : null}
            </form>
          </div>
          <SheetFooter className="flex-wrap gap-2 border-t sm:flex-row sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {editing ? (
                <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>
                  Eliminar
                </Button>
              ) : null}
              {editing && editing.status === "active" && !editing.loose ? (
                <Button type="button" variant="outline" onClick={() => setConfirmRenew(true)}>
                  Cargo ya hecho
                </Button>
              ) : null}
              {editing && editing.status === "active" && !editing.loose ? (
                <Button type="button" variant="outline" onClick={() => setConfirmSkip(true)}>
                  Saltar este cargo
                </Button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" form="subscription-form" disabled={saving}>
                {saving ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar {editing?.name}</AlertDialogTitle>
            <AlertDialogDescription>Desaparece del resumen y del calendario. El movimiento queda en el historial.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!editing) return;
                void run(() => mutate("subscription.delete", { id: editing.id }), "Suscripción eliminada.").then((ok) => {
                  if (ok) close();
                });
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmRenew} onOpenChange={setConfirmRenew}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pasar al siguiente cargo</AlertDialogTitle>
            <AlertDialogDescription>
              {editing ? `El próximo cargo de ${editing.name} pasará al ${formatDate(nextRenewal)}. El importe no cambia.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!editing) return;
                void run(() => mutate("subscription.renew", { id: editing.id }), "Siguiente cargo anotado.").then((ok) => {
                  if (ok) close();
                });
              }}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmSkip} onOpenChange={setConfirmSkip}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Saltar este cargo</AlertDialogTitle>
            <AlertDialogDescription>
              {editing ? `El cargo del ${formatDate(editing.nextChargeDate)} no se cuenta. El siguiente es el ${formatDate(nextRenewal)}.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!editing) return;
                void run(() => mutate("subscription.skip", { id: editing.id }), "Cargo saltado.").then((ok) => {
                  if (ok) close();
                });
              }}
            >
              Saltar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block">{label}</Label>
      {children}
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function InvoiceBlock({ id }: { id: string }) {
  const { data, mutate } = useLedger();
  const [busy, setBusy] = useState(false);
  const current = data?.subscriptions.find((item) => item.id === id);
  if (!current) return null;

  async function attach(file: File) {
    if (file.size > 2 * 1024 * 1024) {
      await run(async () => {
        throw new Error("La factura no puede pasar de 2 MB.");
      }, "");
      return;
    }
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = () => reject(new Error("No se ha podido leer el archivo."));
      reader.readAsDataURL(file);
    });
    setBusy(true);
    await run(
      () => mutate("invoice.attach", { id, filename: file.name, mime: file.type || "application/pdf", dataBase64 }),
      "Factura guardada en este ordenador.",
    );
    setBusy(false);
  }

  return (
    <div className="sm:col-span-2">
      <p className="text-sm font-medium">Factura</p>
      <p className="mt-1 text-xs text-muted-foreground">PDF o imagen, hasta 2 MB. Se queda en este ordenador y no entra en la copia JSON.</p>
      {current.invoice ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <a className="text-sm text-primary underline-offset-4 hover:underline" href={`/api/invoice/${current.id}`} target="_blank" rel="noreferrer">
            {current.invoice.name}
          </a>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void run(() => mutate("invoice.remove", { id }), "Factura quitada.").finally(() => setBusy(false));
            }}
          >
            Quitar
          </Button>
        </div>
      ) : null}
      <Input
        className="mt-2 h-9"
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void attach(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
