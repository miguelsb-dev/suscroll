import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist_Mono, Instrument_Sans, Libre_Baskerville } from "next/font/google";
import { Providers } from "@/components/providers";
import { getLedger } from "@/lib/store";
import type { LedgerView } from "@/lib/types";
import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const serif = Libre_Baskerville({
  variable: "--font-libre",
  subsets: ["latin"],
  weight: "400",
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Suscroll",
  description: "Pergamino de suscripciones para uso personal. Anotas cada cuota y ves, antes del cargo, cuánto vas a pagar.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  let initial: LedgerView | null = null;
  let initialError: string | null = null;
  try {
    initial = await getLedger();
  } catch (error) {
    initialError = error instanceof Error ? error.message : "No se han podido leer los datos.";
  }

  return (
    <html lang="es" className={`${sans.variable} ${serif.variable} ${mono.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full antialiased">
        <Providers initial={initial} initialError={initialError}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
