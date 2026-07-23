"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Link2 } from "lucide-react";
import { toast } from "sonner";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

async function copyText(value: string, okMsg: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(okMsg);
    return true;
  } catch {
    toast.error("No se pudo copiar");
    return false;
  }
}

/** Badge Nº envío + copiar (para listas). */
export function EnvioNumeroBadge({
  codigo,
  className,
  stopPropagation,
}: {
  codigo: string;
  className?: string;
  stopPropagation?: boolean;
}) {
  const numero = formatNumeroEnvio(codigo);
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      title="Copiar número de envío"
      onClick={async (e) => {
        if (stopPropagation) {
          e.preventDefault();
          e.stopPropagation();
        }
        const ok = await copyText(numero, `Número copiado: ${numero}`);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }
      }}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-primary transition hover:bg-primary/15",
        className,
      )}
    >
      <span className="truncate">Nº {numero}</span>
      {copied ? (
        <Check className="size-3 shrink-0" aria-hidden />
      ) : (
        <Copy className="size-3 shrink-0 opacity-70" aria-hidden />
      )}
    </button>
  );
}

/** Panel completo en detalle: número, copiar link, abrir seguimiento. */
export function EnvioCodigoSharePanel({
  codigo,
  trackingUrl,
}: {
  codigo: string;
  trackingUrl: string;
}) {
  const numero = formatNumeroEnvio(codigo);

  return (
    <div className="surface-card space-y-3 p-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Número de envío
        </p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-primary">
          {numero}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Pasale este número al destinatario si perdió el mensaje. Entra en
          tukit.app → Seguimiento.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => copyText(numero, `Número copiado: ${numero}`)}
          className={cn(
            buttonVariants({ variant: "default" }),
            "min-h-11 flex-1",
          )}
        >
          <Copy className="mr-2 size-4" />
          Copiar número
        </button>
        <button
          type="button"
          onClick={() => copyText(trackingUrl, "Link de seguimiento copiado")}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "min-h-11 flex-1",
          )}
        >
          <Link2 className="mr-2 size-4" />
          Copiar link
        </button>
        <a
          href={trackingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "min-h-11 flex-1",
          )}
        >
          <ExternalLink className="mr-2 size-4" />
          Abrir seguimiento
        </a>
      </div>
    </div>
  );
}
