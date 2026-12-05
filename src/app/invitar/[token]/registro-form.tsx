"use client";

import { useState, useTransition } from "react";
import {
  accesoErrorClass,
  accesoFieldClass as field,
} from "@/components/acceso/styles";
import { loginUrlConAviso } from "@/components/acceso/login-url";
import { useIniciarSesion } from "@/components/acceso/use-iniciar-sesion";
import {
  registrarChoferViaInvitacion,
  registrarViaInvitacion,
  type RegistroInvitacionResult,
} from "./actions";

function useRegistro() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [ingresando, setIngresando] = useState(false);
  const iniciarSesion = useIniciarSesion();

  function run(
    password: string,
    action: () => Promise<RegistroInvitacionResult>,
  ) {
    setError("");
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setIngresando(true);
      await iniciarSesion({
        loginId: result.loginId,
        password,
        fallbackUrl: loginUrlConAviso("cuenta_creada", result.loginLabel),
      });
    });
  }

  return { pending: pending || ingresando, ingresando, error, run };
}

function ErrorBox({ error }: { error: string }) {
  if (!error) return null;
  return (
    <p className={accesoErrorClass} role="alert">
      {error}
    </p>
  );
}

function SubmitButton({
  pending,
  ingresando,
}: {
  pending: boolean;
  ingresando: boolean;
}) {
  return (
    <button
      type="submit"
      className="tukit-btn-primary h-11 w-full disabled:opacity-60"
      disabled={pending}
    >
      {ingresando ? "Entrando…" : pending ? "Creando cuenta…" : "Crear cuenta"}
    </button>
  );
}

function Pie({ venceLabel }: { venceLabel: string }) {
  return (
    <p className="tukit-body mt-4 text-center text-xs text-white/35">
      Link de un solo uso · vence el {venceLabel}
    </p>
  );
}

export function InvitacionRegistroForm({
  token,
  clienteNombre,
  logisticaNombre,
  venceLabel,
}: {
  token: string;
  clienteNombre: string;
  logisticaNombre: string;
  venceLabel: string;
}) {
  const { pending, ingresando, error, run } = useRegistro();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = (form.get("password") as string) ?? "";
    run(password, () => registrarViaInvitacion({ token, password }));
  }

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#05BA75]">
          Invitación de {logisticaNombre}
        </p>
        <h2 className="tukit-display mt-2 text-xl font-semibold tracking-tight">
          Bienvenido a tukit.app, {clienteNombre}
        </h2>
        <p className="tukit-body mt-2 text-sm text-white/45">
          Elegí tu contraseña para entrar al portal.
        </p>
        <p className="tukit-body mt-1 text-xs text-white/35">
          Usuario: <span className="text-white/60">{clienteNombre}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Contraseña</span>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className={field}
            placeholder="Mínimo 6 caracteres"
          />
        </label>

        <ErrorBox error={error} />
        <SubmitButton pending={pending} ingresando={ingresando} />
      </form>

      <Pie venceLabel={venceLabel} />
    </div>
  );
}

export function InvitacionChoferRegistroForm({
  token,
  choferNombre,
  logisticaNombre,
  venceLabel,
}: {
  token: string;
  choferNombre: string;
  logisticaNombre: string;
  venceLabel: string;
}) {
  const { pending, ingresando, error, run } = useRegistro();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = (form.get("email") as string) ?? "";
    const password = (form.get("password") as string) ?? "";
    run(password, () =>
      registrarChoferViaInvitacion({ token, email, password }),
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#05BA75]">
          Invitación de {logisticaNombre}
        </p>
        <h2 className="tukit-display mt-2 text-xl font-semibold tracking-tight">
          Bienvenido a tukit.app, {choferNombre}
        </h2>
        <p className="tukit-body mt-2 text-sm text-white/45">
          Creá tu acceso de chofer con email y contraseña.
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
            className={field}
            placeholder="tu@email.com"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Contraseña</span>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className={field}
            placeholder="Mínimo 6 caracteres"
          />
        </label>

        <ErrorBox error={error} />
        <SubmitButton pending={pending} ingresando={ingresando} />
      </form>

      <Pie venceLabel={venceLabel} />
    </div>
  );
}
