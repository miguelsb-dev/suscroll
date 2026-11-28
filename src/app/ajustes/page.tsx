"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { datedName, downloadText } from "@/lib/csv";
import { centsToInput, parseAmount } from "@/lib/money";
import { ALERT_DAYS, CATEGORY_COLORS, TIME_ZONES, type Category, type LedgerView, type TimeZone } from "@/lib/types";
import { ZONE_LABEL } from "@/lib/labels";
import { Gate, run, useLedger } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AjustesPage() {
  return <Gate>{(data) => <Ajustes data={data} />}</Gate>;
}

function Ajustes({ data }: { data: LedgerView }) {
  return (
    <div>
      <PageHeader title="Ajustes" description="El aviso, el presupuesto, tu perfil y la copia. Suscroll no se conecta a bancos ni a proveedores." />
      <Tabs defaultValue="general">
        <TabsList className="h-auto! w-full max-w-full flex-wrap justify-start">
          <TabsTrigger className="h-8!" value="general">General</TabsTrigger>
          <TabsTrigger className="h-8!" value="perfil">Perfil</TabsTrigger>
          <TabsTrigger className="h-8!" value="categorias">Categorías</TabsTrigger>
          <TabsTrigger className="h-8!" value="copia">Copia</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="mt-4">
          <General data={data} />
        </TabsContent>
        <TabsContent value="perfil" className="mt-4">
          <Perfil data={data} />
        </TabsContent>
        <TabsContent value="categorias" className="mt-4">
          <Categorias data={data} />
        </TabsContent>
        <TabsContent value="copia" className="mt-4">
          <Datos data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function General({ data }: { data: LedgerView }) {
  const { mutate } = useLedger();
  const [alertDays, setAlertDays] = useState(String(data.settings.alertDays));
  const [timeZone, setTimeZone] = useState<TimeZone>(data.settings.timeZone);
  const [usd, setUsd] = useState(String(data.settings.rates.USD).replace(".", ","));
  const [gbp, setGbp] = useState(String(data.settings.rates.GBP).replace(".", ","));
  const [monthBudget, setMonthBudget] = useState(data.settings.monthBudgetCents == null ? "" : centsToInput(data.settings.monthBudgetCents));
  const [yearBudget, setYearBudget] = useState(data.settings.yearBudgetCents == null ? "" : centsToInput(data.settings.yearBudgetCents));

  return (
    <form
      className="max-w-xl rounded-2xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const usdValue = Number(usd.replace(",", "."));
        const gbpValue = Number(gbp.replace(",", "."));
        const monthBudgetCents = monthBudget.trim() ? parseAmount(monthBudget) : null;
        const yearBudgetCents = yearBudget.trim() ? parseAmount(yearBudget) : null;
        if (monthBudget.trim() && monthBudgetCents == null) {
          toast.error("El presupuesto del mes no es un importe válido.");
          return;
        }
        if (yearBudget.trim() && yearBudgetCents == null) {
          toast.error("El presupuesto del año no es un importe válido.");
          return;
        }
        void run(
          () =>
            mutate("settings.update", {
              alertDays: Number(alertDays),
              timeZone,
              rates: { USD: usdValue, GBP: gbpValue },
              monthBudgetCents,
              yearBudgetCents,
            }),
          "Ajustes guardados.",
        );
      }}
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="mb-1.5 block" htmlFor="month-budget">
              Presupuesto del mes
            </Label>
            <Input id="month-budget" className="h-9" inputMode="decimal" value={monthBudget} onChange={(event) => setMonthBudget(event.target.value)} />
          </div>
          <div>
            <Label className="mb-1.5 block" htmlFor="year-budget">
              Presupuesto del año
            </Label>
            <Input id="year-budget" className="h-9" inputMode="decimal" value={yearBudget} onChange={(event) => setYearBudget(event.target.value)} />
          </div>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">Déjalos vacíos si no quieres un tope. Se comparan con los cargos ya anotados, en euros.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="mb-1.5 block">Avisar con</Label>
            <Select value={alertDays} onValueChange={setAlertDays}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALERT_DAYS.map((days) => (
                  <SelectItem key={days} value={String(days)}>
                    {days} días
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5 block">Zona horaria</Label>
            <Select value={timeZone} onValueChange={(value) => setTimeZone(value as TimeZone)}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_ZONES.map((zone) => (
                  <SelectItem key={zone} value={zone}>
                    {ZONE_LABEL[zone]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="mb-1.5 block" htmlFor="usd">
              1 dólar en euros
            </Label>
            <Input id="usd" className="h-9" value={usd} onChange={(event) => setUsd(event.target.value)} inputMode="decimal" />
          </div>
          <div>
            <Label className="mb-1.5 block" htmlFor="gbp">
              1 libra en euros
            </Label>
            <Input id="gbp" className="h-9" value={gbp} onChange={(event) => setGbp(event.target.value)} inputMode="decimal" />
          </div>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">El cambio lo escribes tú. Sirve para sumar en euros un cargo en dólares o libras.</p>
        <Button type="submit" className="w-fit">
          Guardar ajustes
        </Button>
      </div>
    </form>
  );
}

function Perfil({ data }: { data: LedgerView }) {
  const { mutate } = useLedger();
  const profile = data.settings.profile ?? { name: "", phone: "", email: "", city: "" };
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [city, setCity] = useState(profile.city);

  return (
    <form
      className="max-w-xl rounded-2xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => mutate("profile.update", { name, phone, email, city }), "Perfil guardado.");
      }}
    >
      <h2 className="font-serif text-2xl">Perfil</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Nombre, teléfono y lo justo para saber de quién es este pergamino. Sale en el informe si lo imprimes, y se queda en este ordenador.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block" htmlFor="profile-name">
            Nombre
          </Label>
          <Input id="profile-name" className="h-9" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        </div>
        <div>
          <Label className="mb-1.5 block" htmlFor="profile-phone">
            Teléfono
          </Label>
          <Input id="profile-phone" className="h-9" value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
        </div>
        <div>
          <Label className="mb-1.5 block" htmlFor="profile-email">
            Correo
          </Label>
          <Input id="profile-email" className="h-9" value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" autoComplete="email" />
        </div>
        <div>
          <Label className="mb-1.5 block" htmlFor="profile-city">
            Ciudad
          </Label>
          <Input id="profile-city" className="h-9" value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" />
        </div>
      </div>
      <Button type="submit" className="mt-4 w-fit">
        Guardar perfil
      </Button>
    </form>
  );
}

function Categorias({ data }: { data: LedgerView }) {
  const { mutate } = useLedger();
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(CATEGORY_COLORS[0]);

  return (
    <div className="max-w-xl rounded-2xl border bg-card p-5">
      <ul className="divide-y">
        {data.categories.map((category) => (
          <CategoryRow key={category.id} category={category} used={data.subscriptions.some((sub) => sub.categoryId === category.id)} />
        ))}
      </ul>
      <form
        className="mt-5 grid gap-3 border-t pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          void run(() => mutate("category.create", { name, color }), "Categoría añadida.").then((ok) => {
            if (ok) setName("");
          });
        }}
      >
        <Label htmlFor="new-category">Nueva categoría</Label>
        <Input id="new-category" className="h-9" value={name} onChange={(event) => setName(event.target.value)} />
        <ColorPicker color={color} onChange={setColor} />
        <Button type="submit" className="w-fit">
          Añadir categoría
        </Button>
      </form>
    </div>
  );
}

function CategoryRow({ category, used }: { category: Category; used: boolean }) {
  const { mutate } = useLedger();
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState(category.color);

  return (
    <li className="grid gap-2 py-3">
      <div className="flex items-center gap-2">
        <span className="size-3 shrink-0 rounded-full" style={{ background: color }} />
        <Input className="h-9" value={name} onChange={(event) => setName(event.target.value)} aria-label={`Nombre de ${category.name}`} />
      </div>
      <ColorPicker color={color} onChange={setColor} />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => void run(() => mutate("category.update", { id: category.id, name, color }), "Categoría guardada.")}>
          Guardar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void run(() => mutate("category.delete", { id: category.id }), "Categoría eliminada.")} disabled={used}>
          Borrar
        </Button>
      </div>
    </li>
  );
}

function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CATEGORY_COLORS.map((swatch) => (
        <button
          key={swatch}
          type="button"
          aria-label={`Color ${swatch}`}
          onClick={() => onChange(swatch)}
          className={`size-6 rounded-full ring-offset-2 ${color === swatch ? "ring-2 ring-primary" : ""}`}
          style={{ background: swatch }}
        />
      ))}
    </div>
  );
}

function Datos({ data }: { data: LedgerView }) {
  const { mutate } = useLedger();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<unknown>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  function exportBackup() {
    const payload = {
      product: "suscroll",
      version: 1,
      exportedAt: new Date().toISOString(),
      ledger: {
        version: data.version,
        settings: data.settings,
        categories: data.categories,
        subscriptions: data.subscriptions,
        incomes: data.incomes ?? [],
        events: data.events,
      },
    };
    downloadText(datedName("suscroll-copia", data.today, "json"), JSON.stringify(payload, null, 2), "application/json");
  }

  return (
    <div className="grid max-w-xl gap-4">
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-serif text-2xl">Copia de seguridad</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          El archivo vive en la carpeta data de Suscroll. Las facturas van aparte, en data/invoices, y no entran en este JSON.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportBackup}>
            Descargar copia
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            Restaurar una copia
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              file
                .text()
                .then((text) => setPending(JSON.parse(text)))
                .catch(() => toast.error("Ese archivo no se puede leer."));
            }}
          />
        </div>
      </section>
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-serif text-2xl">Borrar los datos</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Vacía las suscripciones, los ingresos y el historial. El perfil vuelve a quedar vacío. Las categorías se quedan.</p>
        <Button className="mt-4" variant="destructive" onClick={() => setConfirmReset(true)}>
          Borrar todos los datos
        </Button>
      </section>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar la copia</AlertDialogTitle>
            <AlertDialogDescription>Se sustituyen las suscripciones y los ajustes de ahora. Conviene descargar antes lo que ya tienes.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                void run(() => mutate("backup.import", pending), "Copia restaurada.");
                setPending(null);
              }}
            >
              Restaurar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Borrar todos los datos</AlertDialogTitle>
            <AlertDialogDescription>Las suscripciones, los ingresos, el perfil y el historial desaparecen de este ordenador.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                void run(() => mutate("data.reset"), "Datos borrados.");
                setConfirmReset(false);
              }}
            >
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
