"use client";

import { useState } from "react";
import { LANDING } from "@/lib/landing";

type Status = "idle" | "loading" | "success" | "error";

export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setError("");

    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/contacto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: data.get("nombre"),
          empresa: data.get("empresa"),
          email: data.get("email"),
          envios: data.get("envios"),
          mensaje: data.get("mensaje"),
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!res.ok) {
        setStatus("error");
        setError(json.error || "No se pudo enviar. Probá de nuevo.");
        return;
      }

      setStatus("success");
      form.reset();
    } catch {
      setStatus("error");
      setError("Error de red. Probá de nuevo o escribinos por WhatsApp.");
    }
  }

  const field =
    "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#05BA75]/50 focus:ring-1 focus:ring-[#05BA75]/40";

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Nombre</span>
          <input
            name="nombre"
            required
            maxLength={120}
            className={field}
            placeholder="Tu nombre"
            disabled={status === "loading"}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs text-white/45">Empresa</span>
          <input
            name="empresa"
            required
            maxLength={160}
            className={field}
            placeholder="Nombre de tu negocio"
            disabled={status === "loading"}
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs text-white/45">Email</span>
        <input
          name="email"
          type="email"
          required
          maxLength={200}
          className={field}
          placeholder="vos@empresa.com"
          disabled={status === "loading"}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs text-white/45">
          Cantidad aproximada de envíos / mes
        </span>
        <input
          name="envios"
          required
          maxLength={80}
          className={field}
          placeholder="Ej: 300–500"
          disabled={status === "loading"}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs text-white/45">Mensaje</span>
        <textarea
          name="mensaje"
          required
          rows={4}
          maxLength={2000}
          className={`${field} resize-y`}
          placeholder="Contanos cómo operás hoy"
          disabled={status === "loading"}
        />
      </label>

      {status === "success" ? (
        <p
          role="status"
          className="rounded-xl border border-[#05BA75]/30 bg-[#05BA75]/10 px-4 py-3 text-sm text-[#05BA75]"
        >
          Recibido. Te respondemos a la brevedad.
        </p>
      ) : null}

      {status === "error" ? (
        <p
          role="alert"
          className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "loading"}
        className="tukit-btn-primary w-full disabled:opacity-60 sm:w-auto"
      >
        {status === "loading" ? "Enviando…" : "Enviar consulta"}
      </button>

      <p className="text-xs text-white/40">
        Preferís WhatsApp?{" "}
        <a
          href={LANDING.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#05BA75] underline-offset-2 hover:underline"
        >
          {LANDING.ctaDemo}
        </a>
        {" · "}
        <a href={`mailto:${LANDING.email}`} className="text-[#05BA75] underline-offset-2 hover:underline">
          {LANDING.email}
        </a>
        .
      </p>
    </form>
  );
}
