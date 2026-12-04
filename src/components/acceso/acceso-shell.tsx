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

/** Marco oscuro de las pantallas públicas de acceso (invitar, recuperar). */
export function AccesoShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${display.variable} ${body.variable} tukit-landing relative flex min-h-dvh bg-[#050505] text-white antialiased`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#05BA75]/[0.08] blur-[120px]" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-10">
        <div className="mb-8">
          <TukitLogo compact />
        </div>

        <div className="w-full">{children}</div>

        <p className="mt-6 text-center text-sm text-white/30">
          <Link href="/" className="transition hover:text-white/55">
            ← Volver a tukit.app
          </Link>
        </p>
      </main>
    </div>
  );
}

/** Tarjeta de estado (link usado, vencido, etc.) con acciones. */
export function AccesoEstadoCard({
  titulo,
  children,
  tone = "neutral",
  acciones,
}: {
  titulo: string;
  children?: React.ReactNode;
  tone?: "neutral" | "ok" | "warning";
  acciones?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "w-full rounded-2xl border bg-white/[0.03] p-6 text-center sm:p-8",
        tone === "warning"
          ? "border-amber-300/20"
          : tone === "ok"
            ? "border-[#05BA75]/30"
            : "border-white/[0.09]",
      )}
    >
      <h1 className="tukit-display text-xl font-semibold tracking-tight">
        {titulo}
      </h1>
      {children ? (
        <div className="tukit-body mt-2 space-y-2 text-sm text-white/55">
          {children}
        </div>
      ) : null}
      {acciones ? (
        <div className="mt-6 flex flex-col items-center gap-3">{acciones}</div>
      ) : null}
    </div>
  );
}

export function AccesoPrimaryLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="tukit-btn-primary inline-flex h-11 items-center justify-center px-6"
    >
      {children}
    </Link>
  );
}

export function AccesoSecondaryLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-sm text-[#05BA75] transition hover:text-[#05BA75]/80"
    >
      {children}
    </Link>
  );
}
