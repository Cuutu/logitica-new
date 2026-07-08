"use client";

import { Separator } from "@/components/ui/separator";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";
import { AdminThemeProvider } from "@/components/admin/admin-theme";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import { BrandMark } from "@/components/admin/page-header";

type AdminShellProps = {
  children: React.ReactNode;
  userName: string;
  rol: string;
  logisticaNombre?: string;
  signOutForm: React.ReactNode;
};

export function AdminShell({
  children,
  userName,
  rol,
  logisticaNombre,
  signOutForm,
}: AdminShellProps) {
  return (
    <AdminThemeProvider>
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>

      <div className="flex min-h-screen w-full">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar md:flex">
        <div className="flex h-full flex-col p-5">
          <div className="mb-8">
            <BrandMark />
          </div>
          <AdminNav />
          <div className="mt-auto space-y-3 pt-6">
            <Separator className="bg-sidebar-border" />
            <AdminThemeToggle
              variant="ghost"
              className="w-full justify-start border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
            />
            <p className="truncate px-1 text-xs text-sidebar-foreground/60">
              {logisticaNombre ? `${logisticaNombre} · ` : ""}
              {userName}
            </p>
            {signOutForm}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <AdminMobileNav
              userName={userName}
              signOutForm={signOutForm}
            />
            <BrandMark compact />
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <AdminThemeToggle className="hidden md:inline-flex" />
            <p className="hidden text-sm text-muted-foreground md:block">
              {logisticaNombre && (
                <span className="mr-2 font-medium text-foreground">
                  {logisticaNombre}
                </span>
              )}
              {userName}
              {rol === "SUPERVISOR" && (
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">
                  Solo lectura
                </span>
              )}
            </p>
          </div>
        </header>

        <main
          id="admin-main"
          className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8"
        >
          {children}
        </main>
      </div>
      </div>
    </AdminThemeProvider>
  );
}
