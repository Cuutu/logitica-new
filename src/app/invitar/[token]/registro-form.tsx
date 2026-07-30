"use client";

import { useState, useTransition } from "react";
import {
  registrarChoferViaInvitacion,
  registrarViaInvitacion,
} from "./actions";

const field =
  "h-11 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#05BA75]/50 focus:ring-1 focus:ring-[#05BA75]/40";

export function InvitacionRegistroForm({
  token,
  clienteNombre,
}: {
  token: string;
  clienteNombre: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await registrarViaInvitacion({
        token,
        password: form.get("password") as string,
      });

      if (result && "error" in result && result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6 text-center">
        <h2 className="tukit-display text-xl font-semibold tracking-tight">
          Bienvenido a tukit.app, {clienteNombre}
        </h2>
        <p className="tukit-body mt-2 text-sm text-white/45">
          Elegí tu contraseña para entrar al portal.
        </p>
        <p className="tukit-body mt-1 text-xs text-white/35">
          Usuario:{" "}
          <span className="text-white/60">{clienteNombre}</span>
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
          disabled={pending}
        >
          {pending ? "Creando cuenta…" : "Crear cuenta"}
        </button>
      </form>

      <p className="tukit-body mt-4 text-center text-xs text-white/35">
        Link de un solo uso · vence en 7 días
      </p>
    </div>
  );
}

export function InvitacionChoferRegistroForm({
  token,
  choferNombre,
}: {
  token: string;
  choferNombre: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await registrarChoferViaInvitacion({
        token,
        email: form.get("email") as string,
        password: form.get("password") as string,
      });

      if (result && "error" in result && result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
      <div className="mb-6 text-center">
        <h2 className="tukit-display text-xl font-semibold tracking-tight">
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
          disabled={pending}
        >
          {pending ? "Creando cuenta…" : "Crear cuenta"}
        </button>
      </form>

      <p className="tukit-body mt-4 text-center text-xs text-white/35">
        Link de un solo uso · vence en 7 días
      </p>
    </div>
  );
}
