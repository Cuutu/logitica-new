"use client";

import { Separator } from "@/components/ui/separator";
import { Suspense } from "react";
import { AdminNav, AdminNavProgress } from "@/components/admin/admin-nav";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";
import { AdminGlassBottomNav } from "@/components/admin/admin-glass-bottom-nav";
import { AdminThemeProvider } from "@/components/admin/admin-theme";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import { BrandMark } from "@/components/admin/page-header";
import { brandingStyle, type LogisticaBranding } from "@/lib/logistica-branding";

type AdminShellProps = {
  children: React.ReactNode;
  userName: string;
  rol: string;
  branding?: LogisticaBranding | null;
  signOutForm: React.ReactNode;
  signOutHeader: React.ReactNode;
};

export function AdminShell({
  children,
  userName,
  rol,
  branding,
  signOutForm,
  signOutHeader,
}: AdminShellProps) {
  const brandStyle = brandingStyle(branding?.colorPrimary);
  return (
    <AdminThemeProvider>
      <div style={brandStyle} className="contents">
        <Suspense fallback={null}>
          <AdminNavProgress />
        </Suspense>
        <a
          href="#admin-main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Saltar al contenido
        </a>

        <div className="flex min-h-screen w-full">
          <aside className="relative hidden w-[17rem] shrink-0 flex-col border-r border-sidebar-border/60 bg-sidebar md:flex">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.12),transparent_70%)]" />
            <div className="relative flex h-full flex-col p-5">
              <div className="mb-7">
                <BrandMark branding={branding} />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <AdminNav />
              </div>
              <div className="mt-auto space-y-3 pt-5">
                <Separator className="bg-sidebar-border/80" />
                <AdminThemeToggle
                  variant="ghost"
                  className="w-full justify-start border-sidebar-border/60 bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
                />
                <div className="rounded-xl border border-sidebar-border/50 bg-sidebar-accent/40 px-3 py-2.5">
                  <p className="truncate text-xs font-medium text-sidebar-foreground">
                    {userName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-sidebar-foreground/50">
                    {branding?.nombre ? `${branding.nombre} · ` : ""}
                    {rol === "SUPERVISOR" ? "Solo lectura" : "Operador"}
                  </p>
                </div>
                {signOutForm}
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col bg-background">
            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75 md:px-8">
              <div className="flex min-w-0 items-center gap-3 md:hidden">
                <AdminMobileNav
                  branding={branding}
                  signOutForm={signOutForm}
                />
                <BrandMark compact branding={branding} />
              </div>
              <div className="hidden md:block" />
              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                <AdminThemeToggle className="hidden md:inline-flex" />
                {/* TEMP oculto — data ya está en sidebar + logout
                <div className="hidden items-center gap-2 rounded-full border border-border/70 bg-muted/40 px-3 py-1.5 md:flex">
                  {branding?.nombre ? (
                    <span className="text-xs font-medium text-foreground">
                      {branding.nombre}
                    </span>
                  ) : null}
                  <span className="text-xs text-muted-foreground">{userName}</span>
                  {rol === "SUPERVISOR" ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Solo lectura
                    </span>
                  ) : null}
                </div>
                */}
                {rol === "SUPERVISOR" ? (
                  <span className="hidden rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground md:inline">
                    Solo lectura
                  </span>
                ) : null}
                {signOutHeader}
              </div>
            </header>

            <main
              id="admin-main"
              className="mx-auto w-full max-w-7xl flex-1 p-4 pb-28 md:p-8 md:pb-8"
            >
              {children}
            </main>
            <AdminGlassBottomNav />
          </div>
        </div>
      </div>
    </AdminThemeProvider>
  );
}
