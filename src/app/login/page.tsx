"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import { TukitLogo } from "@/components/landing/tukit-logo";
import {
  LOGIN_AVISO_TEXTO,
  parseLoginAviso,
} from "@/components/acceso/login-url";
import { accesoOkClass } from "@/components/acceso/styles";
import { LANDING } from "@/lib/landing";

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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/";
  const relogin = searchParams.get("relogin") === "1";
  const reason = searchParams.get("reason");
  const aviso = parseLoginAviso(searchParams.get("aviso"));
  const [usuario, setUsuario] = useState(
    () => searchParams.get("usuario")?.trim().slice(0, 254) ?? "",
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      email: usuario,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Usuario o contraseña incorrectos");
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  }

  const field =
    "h-11 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#05BA75]/50 focus:ring-1 focus:ring-[#05BA75]/40";

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="tukit-display text-xl font-semibold tracking-tight">
          Ingresar
        </h2>
        <p className="tukit-body mt-1.5 text-sm text-white/45">
          Cuenta de operador, chofer o cliente
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">
            Email o usuario
          </span>
          <input
            id="usuario"
            type="text"
            autoComplete="username"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            required
            className={field}
            placeholder="tienda o vos@empresa.com"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Contraseña</span>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus={Boolean(usuario)}
            className={field}
            placeholder="••••••••"
          />
        </label>

        <p className="-mt-1.5 text-right text-xs">
          <Link
            href="/recuperar"
            className="text-[#05BA75] transition hover:text-[#05BA75]/80"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </p>

        {aviso && !relogin && !error ? (
          <p className={accesoOkClass} role="status">
            {LOGIN_AVISO_TEXTO[aviso]}
          </p>
        ) : null}

        {relogin ? (
          <p className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white/55">
            {reason === "logistica_inactiva"
              ? "Tu logística está desactivada. Contactá al administrador de la plataforma."
              : reason === "password_cambiada"
                ? "Tu contraseña cambió y se cerró esta sesión. Entrá con la contraseña nueva."
                : "Sesión vieja o inválida. Volvé a ingresar."}
          </p>
        ) : null}

        {error ? (
          <p
            className="rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2.5 text-sm text-red-200"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="tukit-btn-primary h-11 w-full disabled:opacity-60"
          disabled={loading}
        >
          {loading ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div
      className={`${display.variable} ${body.variable} tukit-landing relative flex min-h-dvh bg-[#050505] text-white antialiased`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#05BA75]/[0.08] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)
            `,
            backgroundSize: "48px 48px",
            maskImage:
              "radial-gradient(ellipse at 30% 40%, black 15%, transparent 70%)",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/tukit-mark.png"
          alt=""
          className="absolute -left-8 top-24 h-64 w-64 opacity-[0.06] object-contain sm:h-80 sm:w-80 lg:left-[8%] lg:top-1/2 lg:h-[28rem] lg:w-[28rem] lg:-translate-y-1/2"
        />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col lg:grid lg:grid-cols-[1.05fr_0.95fr]">
        {/* Brand panel */}
        <aside className="hidden flex-col justify-between px-10 py-10 lg:flex xl:px-14">
          <TukitLogo />

          <div className="max-w-md">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
              Acceso operadores
            </p>
            <h1 className="tukit-display mt-4 text-[clamp(2.4rem,4vw,3.5rem)] font-bold leading-[0.95] tracking-[-0.04em]">
              Tu logística.
              <br />
              <span className="text-[#05BA75]">Bajo control.</span>
            </h1>
            <p className="tukit-body mt-5 text-base leading-relaxed text-white/45">
              Envíos, rutas, choferes y seguimiento — en un solo lugar.
            </p>

            <ul className="mt-8 space-y-3">
              {[
                "Panel de operación del día",
                "App de chofer en calle",
                "Tracking para el cliente",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-sm text-white/60"
                >
                  <span className="size-1.5 shrink-0 rounded-[1px] bg-[#05BA75]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/30">
            © {new Date().getFullYear()} {LANDING.displayName}
          </p>
        </aside>

        {/* Form panel */}
        <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
          <div className="mb-8 lg:hidden">
            <TukitLogo compact />
          </div>

          <div className="w-full max-w-sm">
            <Suspense
              fallback={
                <div className="h-72 animate-pulse rounded-2xl border border-white/[0.07] bg-white/[0.03]" />
              }
            >
              <LoginForm />
            </Suspense>

            <p className="tukit-body mt-6 text-center text-sm text-white/35">
              ¿Todavía no tenés acceso?{" "}
              <a
                href={LANDING.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#05BA75] transition hover:text-[#05BA75]/80"
              >
                Solicitar acceso
              </a>
            </p>
            <p className="mt-3 text-center text-sm text-white/30">
              <Link href="/" className="transition hover:text-white/55">
                ← Volver a tukit.app
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
