"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import {
  LayoutDashboard,
  Building2,
  Wallet,
  ScrollText,
  Rocket,
  Menu,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { TukitLogo } from "@/components/landing/tukit-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tukit-display",
});

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tukit-body",
});

const NAV: { href: string; label: string; icon: LucideIcon; exact?: boolean }[] =
  [
    { href: "/superadmin", label: "Resumen", icon: LayoutDashboard, exact: true },
    { href: "/superadmin/logisticas", label: "Logísticas", icon: Building2 },
    { href: "/superadmin/onboarding", label: "Onboarding", icon: Rocket },
    { href: "/superadmin/liquidaciones", label: "Liquidaciones", icon: Wallet },
    { href: "/superadmin/auditoria", label: "Auditoría", icon: ScrollText },
  ];

function sectionTitle(pathname: string): string {
  if (pathname.startsWith("/superadmin/logisticas")) return "Logísticas";
  if (pathname.startsWith("/superadmin/onboarding")) return "Onboarding";
  if (pathname.startsWith("/superadmin/liquidaciones")) return "Liquidaciones";
  if (pathname.startsWith("/superadmin/auditoria")) return "Auditoría";
  return "Resumen";
}

function NavLinks({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className={cn("flex flex-col gap-1", className)} aria-label="Superadmin">
      {NAV.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "sa-touch flex items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              active
                ? "bg-[rgba(5,186,117,0.14)] text-[#05ba75]"
                : "text-white/55 hover:bg-white/[0.04] hover:text-white/90",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SuperadminShell({
  children,
  userName,
  signOutAction,
}: {
  children: React.ReactNode;
  userName: string;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const title = sectionTitle(pathname);

  return (
    <div
      className={cn(
        display.variable,
        body.variable,
        "tukit-superadmin dark flex min-h-dvh text-foreground antialiased",
      )}
    >
      <aside className="relative hidden w-[15.5rem] shrink-0 flex-col border-r border-white/[0.08] bg-[var(--sidebar)] lg:flex">
        <div className="flex h-14 items-center border-b border-white/[0.08] px-4">
          <TukitLogo compact href="/superadmin" />
        </div>
        <div className="flex flex-1 flex-col p-3">
          <NavLinks />
          <div className="mt-auto space-y-2 border-t border-white/[0.08] pt-3">
            <p className="truncate px-3 text-xs font-medium text-white/80">
              {userName}
            </p>
            <p className="px-3 text-[11px] text-white/40">Superadmin</p>
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="sa-touch w-full justify-start gap-2 text-white/55 hover:text-white"
              >
                <LogOut className="size-3.5" />
                Salir
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/[0.08] bg-[#050505]/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className="sa-touch inline-flex items-center justify-center rounded-xl border border-white/10 bg-[var(--tukit-surface)]"
              aria-label="Abrir menú"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[min(100%,18rem)] border-white/10 bg-[var(--sidebar)] p-0 text-foreground"
            >
              <SheetHeader className="border-b border-white/[0.08] px-4 py-3 text-left">
                <SheetTitle className="sr-only">Menú Superadmin</SheetTitle>
                <TukitLogo compact href="/superadmin" />
              </SheetHeader>
              <div className="flex h-full flex-col p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <NavLinks onNavigate={() => setOpen(false)} />
                <div className="mt-auto space-y-2 border-t border-white/[0.08] pt-3">
                  <p className="truncate px-3 text-xs font-medium text-white/80">
                    {userName}
                  </p>
                  <p className="px-3 text-[11px] text-white/40">Superadmin</p>
                  <form action={signOutAction}>
                    <Button
                      type="submit"
                      variant="ghost"
                      className="sa-touch w-full justify-start gap-2 text-white/55"
                    >
                      <LogOut className="size-3.5" />
                      Salir
                    </Button>
                  </form>
                </div>
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold tracking-tight text-white">
              {title}
            </p>
          </div>
          <TukitLogo compact variant="mark" href="/superadmin" className="shrink-0" />
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
