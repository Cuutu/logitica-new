import Link from "next/link";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import { TukitLogo } from "@/components/landing/tukit-logo";
import { getInvitacionPublica } from "@/lib/portal-invitacion";
import { getChoferInvitacionPublica } from "@/lib/chofer-invitacion";
import {
  InvitacionChoferRegistroForm,
  InvitacionRegistroForm,
} from "./registro-form";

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
  params: Promise<{ token: string }>;
};

export default async function InvitarPage({ params }: PageProps) {
  const { token } = await params;
  const [clienteInv, choferInv] = await Promise.all([
    getInvitacionPublica(token),
    getChoferInvitacionPublica(token),
  ]);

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

        {clienteInv ? (
          <InvitacionRegistroForm
            token={clienteInv.token}
            clienteNombre={clienteInv.clienteNombre}
          />
        ) : choferInv ? (
          <InvitacionChoferRegistroForm
            token={choferInv.token}
            choferNombre={choferInv.choferNombre}
          />
        ) : (
          <div className="w-full rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 text-center sm:p-8">
            <h1 className="tukit-display text-xl font-semibold tracking-tight">
              Link inválido
            </h1>
            <p className="tukit-body mt-2 text-sm text-white/50">
              Este link ya se usó, venció o no existe. Pedile a tu logística uno
              nuevo.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-block text-sm text-[#05BA75] hover:text-[#05BA75]/80"
            >
              Ir al login
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-white/30">
          <Link href="/" className="transition hover:text-white/55">
            ← Volver a tukit.app
          </Link>
        </p>
      </main>
    </div>
  );
}
