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
import { Separator } from "@/components/ui/separator";

type AdminMobileNavProps = {
  userName: string;
  signOutForm: React.ReactNode;
};

export function AdminMobileNav({ userName, signOutForm }: AdminMobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex size-11 items-center justify-center rounded-lg border bg-background md:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-sidebar text-sidebar-foreground">
        <SheetHeader>
          <SheetTitle className="text-left text-sidebar-foreground">
            Reparto
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 flex flex-col gap-4">
          <AdminNav onNavigate={() => setOpen(false)} />
          <Separator className="bg-sidebar-border" />
          <AdminThemeToggle
            variant="ghost"
            className="w-full justify-start border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
          />
          <p className="truncate px-1 text-xs text-sidebar-foreground/60">
            {userName}
          </p>
          {signOutForm}
        </div>
      </SheetContent>
    </Sheet>
  );
}
