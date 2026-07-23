"use client";

import { Menu } from "lucide-react";

export function DemoAppHeader({
  onMenu,
  onSalir,
}: {
  onMenu?: () => void;
  onSalir?: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-3 py-2.5 backdrop-blur-xl">
      <button
        type="button"
        onClick={onMenu}
        className="flex size-9 items-center justify-center rounded-lg text-foreground active:bg-muted/50"
        aria-label="Menú"
      >
        <Menu className="size-5" />
      </button>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/tukit-mark.png"
        alt="tukit"
        width={28}
        height={28}
        className="size-7 rounded-full object-contain"
      />

      <button
        type="button"
        onClick={onSalir}
        className="rounded-full border border-border/80 px-3 py-1.5 text-xs font-medium text-foreground active:bg-muted/40"
      >
        Salir
      </button>
    </header>
  );
}
