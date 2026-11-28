"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Ellipsis, Plus, Search, Trash2 } from "lucide-react";
import { isOverdue, isUpcoming, monthlyEur } from "@/lib/calc";
import { datedName, downloadText, subscriptionsCsv } from "@/lib/csv";
import { relativeDay } from "@/lib/dates";
import { CYCLE_LABEL } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import type { LedgerView, Subscription } from "@/lib/types";
import { Gate, run, useLedger } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function SuscripcionesPage() {
  return (
    <Suspense fallback={null}>
      <Gate>{(data) => <Lista data={data} />}</Gate>
    </Suspense>
  );
}

function Lista({ data }: { data: LedgerView }) {
  const params = useSearchParams();
  const { openSubscription, mutate } = useLedger();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(params.get("aviso") === "1" ? "aviso" : "all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("date");
  const [pendingDelete, setPendingDelete] = useState<Subscription | null>(null);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = data.subscriptions.filter((sub) => {
      if (status === "aviso" && !isOverdue(sub, data.today) && !isUpcoming(sub, data.today, data.settings.alertDays)) return false;
      if (status === "overdue" && !isOverdue(sub, data.today)) return false;
      if (status !== "all" && status !== "aviso" && status !== "overdue" && sub.status !== status) return false;
      if (category !== "all" && sub.categoryId !== category) return false;
      if (!needle) return true;
      const categoryName = data.categories.find((item) => item.id === sub.categoryId)?.name ?? "";
      return [sub.name, sub.provider, sub.notes, sub.paymentMethod, categoryName].join(" ").toLowerCase().includes(needle);
    });
    const rank = (sub: Subscription) => (sub.status === "cancelled" ? 2 : sub.status === "paused" ? 1 : 0);
    return filtered.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "es");
      if (sort === "amount") return monthlyEur(b, data.settings.rates) - monthlyEur(a, data.settings.rates);
      const day = (sub: Subscription) => (sub.loose ? "9999-99-99" : sub.nextChargeDate);
      return rank(a) - rank(b) || day(a).localeCompare(day(b));
    });
  }, [category, data, query, sort, status]);

  return (
    <div>
      <PageHeader
        title="Suscripciones"
        description={`${data.subscriptions.length} en el pergamino. ${rows.length} con el filtro de ahora.`}
        action={
          <>
            <Button variant="outline" onClick={() => downloadText(datedName("suscroll-suscripciones", data.today, "csv"), subscriptionsCsv(data), "text/csv;charset=utf-8")}>
              Descargar CSV
            </Button>
            <Button onClick={() => openSubscription("create")}>
              <Plus />
              Nueva
            </Button>
          </>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input className="h-9 pl-8" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar" placeholder="Buscar" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-full" aria-label="Estado">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="aviso">Avisos y vencidas</SelectItem>
            <SelectItem value="active">Activas</SelectItem>
            <SelectItem value="paused">Pausadas</SelectItem>
            <SelectItem value="cancelled">Canceladas</SelectItem>
            <SelectItem value="overdue">Sin renovar</SelectItem>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-9 w-full" aria-label="Categoría">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las categorías</SelectItem>
            {data.categories.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-9 w-full" aria-label="Orden">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Por próximo cargo</SelectItem>
            <SelectItem value="name">Por nombre</SelectItem>
            <SelectItem value="amount">Por ritmo mensual</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border bg-card p-8 text-sm text-muted-foreground">No hay suscripciones con ese filtro.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((sub) => {
            const categoryName = data.categories.find((item) => item.id === sub.categoryId)?.name ?? "";
            return (
              <li key={sub.id} className="flex items-center gap-3 px-4 py-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openSubscription("edit", sub)}>
                  <span className="block truncate text-sm font-medium">{sub.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {categoryName}
                    {sub.provider ? ` · ${sub.provider}` : ""} · {sub.loose ? "A lo largo del mes" : `${CYCLE_LABEL[sub.cycle]} · ${relativeDay(data.today, sub.nextChargeDate)}`}
                  </span>
                </button>
                <span className="shrink-0">
                  <StatusPill sub={sub} today={data.today} />
                </span>
                <span className="hidden shrink-0 font-serif tabular-nums sm:block">{formatMoney(monthlyEur(sub, data.settings.rates))}</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Acciones de ${sub.name}`}>
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openSubscription("edit", sub)}>Editar</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openSubscription("duplicate", sub)}>
                      <Copy />
                      Duplicar
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setPendingDelete(sub)}>
                      <Trash2 />
                      Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar {pendingDelete?.name}</AlertDialogTitle>
            <AlertDialogDescription>Desaparece del resumen y del calendario.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!pendingDelete) return;
                void run(() => mutate("subscription.delete", { id: pendingDelete.id }), "Suscripción eliminada.");
                setPendingDelete(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
