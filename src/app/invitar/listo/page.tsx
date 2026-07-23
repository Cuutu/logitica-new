import Link from "next/link";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import { CheckCircle2 } from "lucide-react";
import { TukitLogo } from "@/components/landing/tukit-logo";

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

type PageProps = {
  searchParams: Promise<{ usuario?: string }>;
};

export default async function InvitarListoPage({ searchParams }: PageProps) {
  const { usuario } = await searchParams;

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

        <div className="w-full rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 text-center sm:p-8">
          <CheckCircle2 className="mx-auto size-12 text-[#05BA75]" />
          <h1 className="tukit-display mt-4 text-xl font-semibold tracking-tight">
            Acceso confirmado
          </h1>
          {usuario ? (
            <p className="tukit-body mt-3 text-base text-white/80">
              Usuario: <span className="font-semibold text-white">{usuario}</span>
            </p>
          ) : null}
          <p className="tukit-body mt-2 text-sm text-white/55">
            Ya podés ingresar al portal con tu usuario y contraseña.
          </p>
          <Link
            href="/login"
            className="tukit-btn-primary mt-6 inline-flex h-11 items-center justify-center px-6"
          >
            Ir al login
          </Link>
        </div>

        <p className="mt-6 text-center text-sm text-white/30">
          <Link href="/" className="transition hover:text-white/55">
            ← Volver a tukit.app
          </Link>
        </p>
      </main>
    </div>
  );
}
