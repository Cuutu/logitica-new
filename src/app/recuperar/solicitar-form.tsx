"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import {
  accesoErrorClass,
  accesoFieldClass,
  accesoNoticeClass,
} from "@/components/acceso/styles";
import { solicitarRecuperacion } from "./actions";

export function SolicitarRecuperacionForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const email = (form.get("email") as string) ?? "";

    startTransition(async () => {
      const result = await solicitarRecuperacion({ email });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setEnviado(true);
    });
  }

  if (enviado) {
    return (
      <div className="rounded-2xl border border-[#05BA75]/30 bg-white/[0.03] p-6 text-center sm:p-8">
        <MailCheck className="mx-auto size-10 text-[#05BA75]" aria-hidden />
        <h1 className="tukit-display mt-4 text-xl font-semibold tracking-tight">
          Revisá tu email
        </h1>
        <p className="tukit-body mt-2 text-sm text-white/55" role="status">
          Si el email está registrado, te mandamos un link para elegir una
          contraseña nueva. Vence en 1 hora.
        </p>
        <p className="tukit-body mt-2 text-xs text-white/40">
          ¿No llega? Fijate en spam o promociones, o volvé a pedirlo en unos
          minutos.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            href="/login"
            className="tukit-btn-primary inline-flex h-11 items-center justify-center px-6"
          >
            Volver al login
          </Link>
          <button
            type="button"
            onClick={() => setEnviado(false)}
            className="text-sm text-[#05BA75] transition hover:text-[#05BA75]/80"
          >
            Usar otro email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6">
        <h1 className="tukit-display text-xl font-semibold tracking-tight">
          ¿Olvidaste tu contraseña?
        </h1>
        <p className="tukit-body mt-1.5 text-sm text-white/45">
          Ingresá el email de tu cuenta y te mandamos un link para elegir una
          nueva.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            maxLength={254}
            className={accesoFieldClass}
            placeholder="vos@empresa.com"
          />
        </label>

        {error ? (
          <p className={accesoErrorClass} role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="tukit-btn-primary h-11 w-full disabled:opacity-60"
          disabled={pending}
        >
          {pending ? "Enviando…" : "Enviarme el link"}
        </button>
      </form>

      <p className={`${accesoNoticeClass} mt-5 text-xs`}>
        ¿Entrás con el nombre de tu tienda o no tenés email en tu cuenta?
        Pedile a tu logística un link para cambiar la contraseña.
      </p>

      <p className="mt-5 text-center text-sm text-white/35">
        <Link
          href="/login"
          className="text-[#05BA75] transition hover:text-[#05BA75]/80"
        >
          Volver al login
        </Link>
      </p>
    </div>
  );
}
