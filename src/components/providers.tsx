"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LedgerProvider } from "@/components/ledger";
import { Shell } from "@/components/shell";
import { SubscriptionSheet } from "@/components/subscription-sheet";
import type { LedgerView } from "@/lib/types";

export function Providers({
  children,
  initial,
  initialError,
}: {
  children: React.ReactNode;
  initial: LedgerView | null;
  initialError: string | null;
}) {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="onix"
      enableSystem={false}
      disableTransitionOnChange
      storageKey="suscroll-theme"
      themes={["onix", "tinta", "granate", "marfil"]}
    >
      <TooltipProvider>
        <LedgerProvider initial={initial} initialError={initialError}>
          <Shell>{children}</Shell>
          <SubscriptionSheet />
          <Toaster position="top-center" />
        </LedgerProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
