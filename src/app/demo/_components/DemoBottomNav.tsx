"use client";

import { useRef, type RefObject } from "react";
import { Route, Wallet, BarChart3, Users, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  GlassTabLabel,
  GlassTabSlidingPill,
  glassTabItemClass,
  useSlidingPill,
  useTabBarMinimize,
} from "@/components/ui/glass-tab-bar";
import type { DemoScreen } from "./types";

const leftItems: { id: DemoScreen; label: string; icon: typeof Route }[] = [
  { id: "rutas", label: "Rutas", icon: Route },
  { id: "liquidaciones", label: "Liquidar", icon: Wallet },
];

const rightItems: { id: DemoScreen; label: string; icon: typeof Route }[] = [
  { id: "informes", label: "Informes", icon: BarChart3 },
  { id: "clientes", label: "Clientes", icon: Users },
];

function NavItem({
  id,
  label,
  icon: Icon,
  active,
  minimized,
  onClick,
  setItemRef,
}: {
  id: string;
  label: string;
  icon: typeof Route;
  active: boolean;
  minimized: boolean;
  onClick: () => void;
  setItemRef: (key: string, node: HTMLElement | null) => void;
}) {
  return (
    <button
      type="button"
      ref={(node) => setItemRef(id, node)}
      onClick={onClick}
      className={glassTabItemClass({ active, minimized })}
    >
      <Icon
        className={cn(
          "size-5 transition-transform duration-300",
          minimized && "scale-95",
          active && "stroke-[2.25px]",
        )}
      />
      <GlassTabLabel minimized={minimized}>{label}</GlassTabLabel>
    </button>
  );
}

export function DemoBottomNav({
  screen,
  onNavigate,
  scrollRef,
}: {
  screen: DemoScreen;
  onNavigate: (s: DemoScreen) => void;
  scrollRef?: RefObject<HTMLElement | null>;
}) {
  const minimized = useTabBarMinimize({ scrollRef });
  const barRef = useRef<HTMLDivElement>(null);
  const inicioActive =
    screen === "inicio" || screen === "envios" || screen === "choferes";

  const sideActive = [...leftItems, ...rightItems].some((i) => i.id === screen)
    ? screen
    : null;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    sideActive,
    minimized,
  );

  return (
    <nav className="relative z-40 shrink-0" aria-label="Navegación">
      <div
        className={cn(
          "px-2.5 transition-[padding,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          minimized ? "scale-[0.94] pb-0.5 pt-1.5" : "scale-100 pb-1 pt-2",
        )}
      >
        <div
          ref={barRef}
          className={cn(
            "relative flex items-end justify-between gap-0.5 rounded-[1.35rem] border border-white/12",
            "bg-background/80 shadow-lg shadow-black/30 backdrop-blur-2xl",
            "transition-[padding,border-radius] duration-300",
            minimized ? "rounded-2xl px-1 py-1" : "px-1.5 pb-1.5 pt-1.5",
          )}
        >
          <GlassTabSlidingPill style={style} visible={visible && !inicioActive} />

          <div className="relative z-[1] flex min-w-0 flex-1 items-stretch gap-0.5">
            {leftItems.map(({ id, label, icon }) => (
              <NavItem
                key={id}
                id={id}
                label={label}
                icon={icon}
                active={screen === id}
                minimized={minimized}
                onClick={() => onNavigate(id)}
                setItemRef={setItemRef}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate("inicio")}
            className={cn(
              "relative z-[1] flex w-[4.25rem] shrink-0 flex-col items-center transition-[gap,margin] duration-300",
              minimized ? "-mt-4 gap-0" : "-mt-7 gap-1",
            )}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full border-4 border-background shadow-lg shadow-black/30 transition-all duration-300",
                minimized ? "size-11" : "size-14",
                inicioActive
                  ? "bg-primary text-primary-foreground ring-2 ring-primary/35"
                  : "bg-primary/95 text-primary-foreground active:scale-95",
              )}
            >
              <Home
                className={cn(
                  "transition-all duration-300",
                  minimized ? "size-5" : "size-6",
                  inicioActive && "stroke-[2.25px]",
                )}
              />
            </span>
            <GlassTabLabel
              minimized={minimized}
              className={cn(
                "text-[10px] font-semibold",
                inicioActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              Inicio
            </GlassTabLabel>
          </button>

          <div className="relative z-[1] flex min-w-0 flex-1 items-stretch gap-0.5">
            {rightItems.map(({ id, label, icon }) => (
              <NavItem
                key={id}
                id={id}
                label={label}
                icon={icon}
                active={screen === id}
                minimized={minimized}
                onClick={() => onNavigate(id)}
                setItemRef={setItemRef}
              />
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
}
