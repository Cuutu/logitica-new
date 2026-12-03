import type { ReactNode } from "react";
import Link from "next/link";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import { TukitLogo } from "@/components/landing/tukit-logo";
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

type AyudaShellProps = {
  children: ReactNode;
  /** Ancho del contenido: índice más ancho, guía más estrecha */
  maxWidthClassName?: string;
  navEnd?: ReactNode;
};

export function AyudaShell({
  children,
  maxWidthClassName = "max-w-3xl",
  navEnd,
}: AyudaShellProps) {
  return (
    <div
      className={cn(
        display.variable,
        body.variable,
        "min-h-dvh bg-[#0b1220] text-white antialiased",
      )}
      style={{ fontFamily: "var(--font-tukit-body)" }}
    >
      <header className="border-b border-white/10 px-4 py-4">
        <div
          className={cn(
            "mx-auto flex items-center justify-between gap-3",
            maxWidthClassName,
          )}
        >
          <TukitLogo
            compact
            href="/"
            ariaLabel="tukit.app — inicio"
          />
          {navEnd ?? (
            <Link
              href="/login"
              className="rounded-lg px-2 py-1.5 text-sm text-white/60 transition-colors hover:text-[#05ba75] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70"
            >
              Entrar
            </Link>
          )}
        </div>
      </header>
      <main
        className={cn("mx-auto px-4 py-8 sm:py-10", maxWidthClassName)}
      >
        {children}
      </main>
    </div>
  );
}

export function ayudaDisplayFontStyle() {
  return { fontFamily: "var(--font-tukit-display)" } as const;
}
