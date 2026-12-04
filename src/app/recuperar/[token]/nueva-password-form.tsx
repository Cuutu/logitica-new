"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  accesoErrorClass,
  accesoFieldClass,
} from "@/components/acceso/styles";
import { loginUrlConAviso } from "@/components/acceso/login-url";
import { useIniciarSesion } from "@/components/acceso/use-iniciar-sesion";
import { restablecerPassword } from "../actions";

export function NuevaPasswordForm({
  token,
  nombre,
  loginLabel,
}: {
  token: string;
  nombre: string;
  loginLabel: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [linkCaido, setLinkCaido] = useState(false);
  const [ingresando, setIngresando] = useState(false);
  const iniciarSesion = useIniciarSesion();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const password = (form.get("password") as string) ?? "";
    const confirmacion = (form.get("confirmacion") as string) ?? "";

    if (password !== confirmacion) {
      setError("Las contraseñas no coinciden");
      return;
    }

    startTransition(async () => {
      const result = await restablecerPassword({ token, password, confirmacion });
      if ("error" in result) {
        setError(result.error);
        setLinkCaido(
          result.estado === "usado" ||
            result.estado === "vencido" ||
            result.estado === "invalido",
        );
        return;
      }
      setIngresando(true);
      await iniciarSesion({
        loginId: result.loginId,
        password,
        fallbackUrl: loginUrlConAviso("password_actualizada", result.loginLabel),
      });
    });
  }

  const busy = pending || ingresando;

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6">
        <h1 className="tukit-display text-xl font-semibold tracking-tight">
          Elegí una contraseña nueva
        </h1>
        <p className="tukit-body mt-1.5 text-sm text-white/45">
          Hola {nombre}. Después de guardarla entrás directo.
        </p>
        <p className="tukit-body mt-1 text-xs text-white/35">
          Usuario: <span className="text-white/60">{loginLabel}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Ayuda a los gestores de contraseñas a asociar la cuenta. */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          value={loginLabel}
          readOnly
          hidden
        />
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">
            Contraseña nueva
          </span>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            className={accesoFieldClass}
            placeholder="Mínimo 6 caracteres"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">
            Repetí la contraseña
          </span>
          <input
            name="confirmacion"
            type="password"
            required
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            className={accesoFieldClass}
            placeholder="La misma de arriba"
          />
        </label>

        {error ? (
          <div className={accesoErrorClass} role="alert">
            <p>{error}</p>
            {linkCaido ? (
              <Link
                href="/recuperar"
                className="mt-1.5 inline-block font-medium text-white underline underline-offset-2"
              >
                Pedir un link nuevo
              </Link>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          className="tukit-btn-primary h-11 w-full disabled:opacity-60"
          disabled={busy}
        >
          {ingresando ? "Entrando…" : pending ? "Guardando…" : "Guardar y entrar"}
        </button>
      </form>
    </div>
  );
}
