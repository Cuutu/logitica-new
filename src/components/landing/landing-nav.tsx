"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LANDING } from "@/lib/landing";
import { TukitLogo } from "./tukit-logo";
import { cn } from "@/lib/utils";

export function LandingNav({ mode = "home" }: { mode?: "home" | "page" }) {
  const [compact, setCompact] = useState(mode === "page");

  useEffect(() => {
    if (mode === "page") {
      setCompact(true);
      return;
    }

    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setCompact(window.scrollY > 24);
        ticking = false;
      });
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mode]);

  const productHref = mode === "home" ? "#producto" : "/#producto";
  const howHref = mode === "home" ? "#como-funciona" : "/#como-funciona";
  const trackHref = mode === "home" ? "#seguimiento" : "/#seguimiento";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div
        className={cn(
          "pointer-events-auto mx-auto transition-all duration-300 ease-out",
          compact
            ? "mt-3 max-w-[min(100%-1.5rem,48rem)] px-0 sm:mt-4"
            : "mt-0 max-w-6xl px-5 sm:px-8",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between transition-all duration-300 ease-out",
            compact
              ? "h-12 rounded-full border border-white/10 bg-[#0a0a0a]/80 px-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:h-14 sm:px-4"
              : "h-16 rounded-none border border-transparent bg-transparent px-0 sm:h-20",
          )}
        >
          <TukitLogo
            compact
            className={cn(
              "transition-transform duration-300",
              compact && "scale-[0.92]",
            )}
            markClassName={cn(
              "transition-all duration-300",
              compact ? "!size-7" : "",
            )}
          />

          <nav className="flex items-center gap-1 sm:gap-2">
            <a
              href={productHref}
              className={cn(
                "hidden text-sm text-white/55 transition hover:text-white md:inline",
                compact ? "rounded-full px-2.5 py-1.5" : "rounded-full px-3 py-2",
              )}
            >
              Producto
            </a>
            <a
              href={howHref}
              className={cn(
                "hidden text-sm text-white/55 transition hover:text-white md:inline",
                compact ? "rounded-full px-2.5 py-1.5" : "rounded-full px-3 py-2",
              )}
            >
              Cómo funciona
            </a>
            <a
              href={trackHref}
              className={cn(
                "hidden text-sm text-white/55 transition hover:text-white lg:inline",
                compact ? "rounded-full px-2.5 py-1.5" : "rounded-full px-3 py-2",
              )}
            >
              Seguimiento
            </a>
            <a
              href={LANDING.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "hidden border border-[#05BA75]/40 bg-[#05BA75]/10 font-medium text-[#05BA75] transition hover:bg-[#05BA75]/20 sm:inline",
                compact
                  ? "rounded-full px-3 py-1.5 text-xs"
                  : "rounded-full px-3.5 py-2 text-sm",
              )}
            >
              {LANDING.ctaPrimary}
            </a>
            <Link
              href={LANDING.loginUrl}
              className={cn(
                "border border-white/15 font-medium text-white/85 transition hover:border-white/35 hover:text-white",
                compact
                  ? "rounded-full px-3.5 py-1.5 text-xs sm:text-sm"
                  : "rounded-full px-4 py-2 text-sm",
              )}
            >
              Ingresar
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
