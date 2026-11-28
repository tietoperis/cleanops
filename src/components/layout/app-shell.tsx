"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, ClipboardList, LayoutDashboard, RotateCcw, Sparkles, UserX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { COMPANY_NAME } from "@/data/seed";
import { formatDateLongFi } from "@/domain/dates";
import { useToday } from "@/hooks/use-today";
import { useDataContext } from "@/lib/data/data-provider";
import { IS_DEMO } from "@/lib/mode";
import { cn } from "@/lib/utils";
import { DataGate } from "./data-gate";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/vuorosuunnittelu", label: "Vuorosuunnittelu", icon: CalendarClock },
  { href: "/keikat", label: "Keikat", icon: ClipboardList },
  { href: "/tyontekijat", label: "Työntekijät", icon: Users },
  { href: "/poissaolot", label: "Poissaolot", icon: UserX },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-white shadow-sm">
        <Sparkles className="size-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-white">CleanOps</div>
          <div className="text-xs text-sidebar-foreground/70">{COMPANY_NAME}</div>
        </div>
      )}
    </div>
  );
}

function ResetDemoButton({ className }: { className?: string }) {
  const ctx = useDataContext();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className={className} onClick={() => setOpen(true)} data-testid="reset-demo">
        <RotateCcw className="size-4" />
        <span className="hidden sm:inline">Palauta demo</span>
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Palautetaanko demo alkutilaan?"
        description="Kaikki demossa tehdyt muutokset hylätään ja esimerkkidata ladataan uudelleen."
        confirmLabel="Palauta"
        destructive={false}
        onConfirm={() => ctx?.resetDemo()}
      />
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const today = useToday();

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar: full on desktop, icon rail on tablet */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col bg-sidebar text-sidebar-foreground md:flex lg:w-64">
        <div className="flex h-16 items-center px-4 lg:px-5">
          <div className="lg:hidden">
            <Logo compact />
          </div>
          <div className="hidden lg:block">
            <Logo />
          </div>
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1 px-3" aria-label="Päävalikko">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  "justify-center lg:justify-start",
                  active
                    ? "bg-sidebar-accent text-white shadow-[inset_3px_0_0_var(--sidebar-primary)]"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white",
                )}
              >
                <Icon className={cn("size-[18px] shrink-0", active ? "text-sidebar-primary" : "")} />
                <span className="hidden lg:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-sidebar-border p-4 text-xs text-sidebar-foreground/60 lg:block">
          {IS_DEMO ? "Demoympäristö · muutokset vain selaimessa" : "Paikallinen ympäristö · SQLite"}
        </div>
      </aside>

      <div className="md:pl-[72px] lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <div className="md:hidden">
              <Logo compact />
            </div>
            <div className="hidden text-sm text-muted-foreground sm:block">
              {today && (
                <>
                  Tänään <span className="font-medium text-foreground capitalize">{formatDateLongFi(today)}</span>
                </>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {IS_DEMO && (
                <>
                  <span
                    data-testid="demo-indicator"
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold tracking-wide text-amber-800 ring-1 ring-amber-300"
                  >
                    <span className="size-1.5 animate-pulse rounded-full bg-amber-500" />
                    DEMO
                  </span>
                  <ResetDemoButton />
                </>
              )}
              <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                OP
              </div>
            </div>
          </div>
          {/* Mobile navigation */}
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden" aria-label="Päävalikko">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm",
                  isActive(pathname, href)
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <DataGate>{children}</DataGate>
        </main>
      </div>
    </div>
  );
}
