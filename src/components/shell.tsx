"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarDays, FileText, LayoutDashboard, Menu, Plus, Repeat, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLedger } from "@/components/ledger";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useTheme } from "next-themes";

const THEMES = [
  { id: "onix", label: "Ónix" },
  { id: "tinta", label: "Tinta" },
  { id: "granate", label: "Granate" },
  { id: "marfil", label: "Marfil" },
] as const;

const NAV = [
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/suscripciones", label: "Suscripciones", icon: Repeat },
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/informe", label: "Informe", icon: FileText },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Logo({ className }: { className?: string }) {
  return <img src="/logo.png" alt="" className={className ?? "size-9 shrink-0"} />;
}

function Mark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      aria-label="Volver al inicio"
      onClick={() => {
        window.scrollTo(0, 0);
        onNavigate?.();
      }}
      className="flex items-center gap-3 px-3.5 pb-6 pt-5"
    >
      <Logo className="size-12 shrink-0 -translate-y-1.5" />
      <div className="min-w-0">
        <div className="font-serif text-2xl leading-none text-sidebar-primary">Suscroll</div>
        <div className="mt-1 text-[11px] leading-4 text-sidebar-foreground/55">Pergamino de suscripciones</div>
      </div>
    </Link>
  );
}

function ThemePicker() {
  const { setTheme } = useTheme();
  return (
    <div className="px-3 pb-2">
      <p className="px-2 pb-1.5 text-[11px] text-sidebar-foreground/55">Apariencia</p>
      <div className="grid grid-cols-2 gap-1">
        {THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            data-choice={item.id}
            className="theme-choice rounded-md px-2 py-1.5 text-left font-serif text-[13px] hover:bg-sidebar-accent"
            onClick={() => setTheme(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="grid gap-1 px-3">
      {NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { openSubscription } = useLedger();
  const [menu, setMenu] = useState(false);

  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <Mark />
        <NavLinks pathname={pathname} />
        <div className="mt-auto">
          <ThemePicker />
          <div className="p-3 pt-1">
            <Button className="w-full" onClick={() => openSubscription("create")}>
              <Plus />
              Nueva suscripción
            </Button>
            <p className="px-2 pt-3 text-[11px] leading-4 text-sidebar-foreground/55">Los datos se quedan en este ordenador.</p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b bg-background/90 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setMenu(true)} aria-label="Abrir el menú">
              <Menu />
            </Button>
            <Link href="/" aria-label="Volver al inicio" onClick={() => window.scrollTo(0, 0)} className="flex min-w-0 flex-1 items-center gap-2.5">
              <Logo className="size-10 shrink-0 -translate-y-0.5" />
              <div className="min-w-0 font-serif text-2xl leading-none text-primary">Suscroll</div>
            </Link>
            <Button size="icon" aria-label="Nueva suscripción" onClick={() => openSubscription("create")}>
              <Plus />
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="bg-sidebar text-sidebar-foreground sm:max-w-xs">
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <Mark onNavigate={() => setMenu(false)} />
          <NavLinks pathname={pathname} onNavigate={() => setMenu(false)} />
          <div className="mt-6">
            <ThemePicker />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
