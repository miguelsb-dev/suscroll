"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { toast } from "sonner";
import type { LedgerView, Subscription } from "@/lib/types";

type Draft =
  | { mode: "create"; subscription: null }
  | { mode: "edit"; subscription: Subscription }
  | { mode: "duplicate"; subscription: Subscription };

type LedgerContextValue = {
  data: LedgerView | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  mutate: (action: string, payload?: unknown) => Promise<LedgerView>;
  draft: Draft | null;
  closeDraft: () => void;
  openSubscription: (mode: "create" | "edit" | "duplicate", subscription?: Subscription) => void;
};

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({
  children,
  initial,
  initialError,
}: {
  children: React.ReactNode;
  initial: LedgerView | null;
  initialError: string | null;
}) {
  const [data, setData] = useState<LedgerView | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [draft, setDraft] = useState<Draft | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/ledger", { cache: "no-store" });
      const body = (await response.json()) as LedgerView & { error?: string };
      if (!response.ok) throw new Error(body.error || "No se han podido leer los datos.");
      setData(body);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const mutate = useCallback(async (action: string, payload?: unknown) => {
    const response = await fetch("/api/ledger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    const body = (await response.json()) as LedgerView & { error?: string };
    if (!response.ok) throw new Error(body.error || "No se ha podido guardar.");
    setData(body);
    setError(null);
    return body;
  }, []);

  const openSubscription = useCallback((mode: "create" | "edit" | "duplicate", subscription?: Subscription) => {
    if (mode === "create") {
      setDraft({ mode, subscription: null });
      return;
    }
    if (subscription) setDraft({ mode, subscription });
  }, []);

  return (
    <LedgerContext.Provider
      value={{
        data,
        loading,
        error,
        refresh,
        mutate,
        draft,
        closeDraft: () => setDraft(null),
        openSubscription,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const value = useContext(LedgerContext);
  if (!value) throw new Error("useLedger tiene que usarse dentro del proveedor.");
  return value;
}

export function Gate({ children }: { children: (data: LedgerView) => React.ReactNode }) {
  const { data, loading, error, refresh } = useLedger();
  if (loading) {
    return (
      <div className="grid gap-3">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="rounded-2xl border bg-card p-8">
        <h1 className="font-serif text-3xl">No se han podido leer los datos</h1>
        <p className="mt-2 max-w-lg text-sm text-muted-foreground">
          {error || "Hay un problema con el archivo local."} Si acabas de restaurar una copia, vuelve a intentarlo.
        </p>
        <button
          type="button"
          onClick={() => {
            refresh().catch((reason: unknown) => {
              toast.error(reason instanceof Error ? reason.message : "Sigue sin poder leerse.");
            });
          }}
          className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm text-primary-foreground"
        >
          Reintentar
        </button>
      </div>
    );
  }
  return children(data);
}

export async function run(action: () => Promise<unknown>, success: string) {
  try {
    await action();
    toast.success(success);
    return true;
  } catch (reason) {
    toast.error(reason instanceof Error ? reason.message : "No se ha podido guardar.");
    return false;
  }
}
