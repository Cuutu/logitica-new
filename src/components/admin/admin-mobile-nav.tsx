"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import { BrandMark } from "@/components/admin/page-header";
import { Separator } from "@/components/ui/separator";
import type { LogisticaBranding } from "@/lib/logistica-branding";

type AdminMobileNavProps = {
  branding?: LogisticaBranding | null;
  signOutForm: React.ReactNode;
};

export function AdminMobileNav({
  branding,
  signOutForm,
}: AdminMobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex size-11 items-center justify-center rounded-xl border border-border/80 bg-background shadow-sm md:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-80 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <div className="relative flex h-full flex-col p-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.12),transparent_70%)]" />
          <SheetHeader className="relative space-y-0 p-0 text-left">
            <SheetTitle className="sr-only">
              {branding?.nombre ?? "tukit"}
            </SheetTitle>
            <BrandMark branding={branding} />
          </SheetHeader>
          <div className="relative mt-7 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
            <AdminNav onNavigate={() => setOpen(false)} />
            <Separator className="bg-sidebar-border/80" />
            <AdminThemeToggle
              variant="ghost"
              className="w-full justify-start border-sidebar-border/60 bg-sidebar-accent/30 text-sidebar-foreground hover:bg-sidebar-accent"
            />
            {signOutForm}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
