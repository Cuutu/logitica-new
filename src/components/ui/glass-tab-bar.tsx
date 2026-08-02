"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";

/** Scroll down → minimize; scroll up / top → expand. Capture works for window + nested. */
export function useTabBarMinimize(opts?: {
  threshold?: number;
  /** Extra scroll root (e.g. demo phone). Window always listened. */
  scrollRef?: RefObject<HTMLElement | null>;
}) {
  const [minimized, setMinimized] = useState(false);
  const lastY = useRef(0);
  const lastTarget = useRef<EventTarget | null>(null);
  const threshold = opts?.threshold ?? 10;

  useEffect(() => {
    const readY = (target: EventTarget | null): number | null => {
      if (!target || target === document || target === window) {
        return window.scrollY;
      }
      if (target === document.documentElement || target === document.body) {
        return window.scrollY;
      }
      if (target instanceof HTMLElement) {
        return target.scrollTop;
      }
      return null;
    };

    const apply = (y: number, target: EventTarget | null) => {
      if (lastTarget.current !== target) {
        lastTarget.current = target;
        lastY.current = y;
        if (y <= 2) setMinimized(false);
        return;
      }
      const dy = y - lastY.current;
      if (y <= 2) {
        setMinimized(false);
        lastY.current = y;
        return;
      }
      if (Math.abs(dy) < threshold) return;
      setMinimized(dy > 0);
      lastY.current = y;
    };

    const onScroll = (e: Event) => {
      const y = readY(e.target);
      if (y == null) return;
      apply(y, e.target);
    };

    window.addEventListener("scroll", onScroll, { capture: true, passive: true });

    const el = opts?.scrollRef?.current;
    if (el) {
      el.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      el?.removeEventListener("scroll", onScroll);
    };
  }, [opts?.scrollRef, threshold]);

  return minimized;
}

export function useSlidingPill(
  containerRef: RefObject<HTMLElement | null>,
  activeKey: string | null,
  /** Remeasure when chrome size changes (e.g. minimize). */
  layoutKey?: string | number | boolean,
) {
  const itemRefs = useRef(new Map<string, HTMLElement>());
  const [pill, setPill] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [ready, setReady] = useState(false);

  const setItemRef = useCallback((key: string, node: HTMLElement | null) => {
    if (node) itemRefs.current.set(key, node);
    else itemRefs.current.delete(key);
  }, []);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container || !activeKey) {
      setPill(null);
      return;
    }
    const el = itemRefs.current.get(activeKey);
    if (!el) {
      setPill(null);
      return;
    }
    const c = container.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    // Ancestros con scale (minimize) distorsionan getBoundingClientRect.
    // Convertimos a coords de layout del contenedor.
    const scaleX =
      container.offsetWidth > 0 ? c.width / container.offsetWidth : 1;
    const scaleY =
      container.offsetHeight > 0 ? c.height / container.offsetHeight : 1;
    const next = {
      x: (r.left - c.left) / scaleX,
      y: (r.top - c.top) / scaleY,
      w: r.width / scaleX,
      h: r.height / scaleY,
    };
    setPill((prev) =>
      prev &&
      Math.abs(prev.x - next.x) < 0.5 &&
      Math.abs(prev.y - next.y) < 0.5 &&
      Math.abs(prev.w - next.w) < 0.5 &&
      Math.abs(prev.h - next.h) < 0.5
        ? prev
        : next,
    );
    setReady(true);
  }, [activeKey, containerRef]);

  useLayoutEffect(() => {
    measure();
    // Labels + scale animan ~300ms — re-medir en el medio y al final.
    const t1 = window.setTimeout(measure, 160);
    const t2 = window.setTimeout(measure, 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [measure, layoutKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    for (const el of itemRefs.current.values()) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, containerRef, activeKey]);

  const style: CSSProperties = pill
    ? {
        transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
        width: pill.w,
        height: pill.h,
        opacity: ready ? 1 : 0,
      }
    : { opacity: 0, width: 0, height: 0 };

  return { setItemRef, style, visible: !!pill };
}

export function GlassTabEdgeFade({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 h-28",
        className,
      )}
    >
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
      <div
        className="absolute inset-x-0 bottom-0 h-20 backdrop-blur-[10px] supports-[backdrop-filter]:bg-background/10"
        style={{
          maskImage:
            "linear-gradient(to top, black 0%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to top, black 0%, black 35%, transparent 100%)",
        }}
      />
    </div>
  );
}

export function GlassTabShell({
  minimized,
  children,
  className,
  contentClassName,
}: {
  minimized?: boolean;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto max-w-lg px-3 transition-[padding,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        minimized
          ? "scale-[0.94] pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2"
          : "scale-100 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3",
        className,
      )}
    >
      <div
        data-minimized={minimized ? "true" : "false"}
        className={cn(
          "relative flex items-end justify-between gap-0.5 rounded-[1.35rem] border border-white/12",
          "bg-background/55 shadow-lg shadow-black/25",
          "backdrop-blur-2xl supports-[backdrop-filter]:bg-background/38",
          "transition-[padding,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          minimized ? "rounded-2xl px-1 py-1" : "px-1.5 pb-1.5 pt-1.5",
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function GlassTabSlidingPill({
  style,
  visible,
  className,
}: {
  style: CSSProperties;
  visible: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-0 rounded-xl bg-primary/18",
        "transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        !visible && "opacity-0",
        className,
      )}
      style={style}
    />
  );
}

export function glassTabItemClass({
  active,
  minimized,
  featured,
}: {
  active?: boolean;
  minimized?: boolean;
  featured?: boolean;
}) {
  return cn(
    "relative z-[1] flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 font-medium touch-manipulation",
    "transition-[color,min-height,padding,gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
    featured ? "text-[11px]" : "text-[10px]",
    minimized ? "min-h-11 py-1.5 gap-0" : featured ? "min-h-[3.35rem] py-1.5" : "min-h-12 py-1.5",
    active
      ? featured
        ? "text-primary-foreground"
        : "text-primary"
      : "text-muted-foreground hover:text-foreground active:bg-muted/30",
  );
}

export function GlassTabLabel({
  children,
  minimized,
  className,
}: {
  children: ReactNode;
  minimized?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "truncate overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        minimized ? "mt-0 max-h-0 opacity-0" : "max-h-4 opacity-100",
        className,
      )}
    >
      {children}
    </span>
  );
}
