"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  syncIntegracion,
  toggleIntegracion,
  reregisterWebhooks,
  diagnoseTiendanube,
} from "@/app/admin/integraciones/actions";
import { RefreshCw, Webhook, Power, Stethoscope, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

export function IntegracionActions({
  integracionId,
  activa,
  plataforma,
}: {
  integracionId: string;
  activa: boolean;
  plataforma: "TIENDANUBE" | "MERCADOLIBRE";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(
    fn: () => Promise<{
      error?: string;
      success?: boolean;
      created?: number;
      skipped?: number;
    }>,
    okMsg: string,
  ) {
    startTransition(async () => {
      const result = await fn();
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      if (result.created != null) {
        toast.success(
          `${okMsg}: ${result.created} nuevos, ${result.skipped ?? 0} omitidos`,
        );
      } else {
        toast.success(okMsg);
      }
      router.refresh();
    });
  }

  function runDiagnose() {
    if (plataforma !== "TIENDANUBE") return;
    startTransition(async () => {
      const d = await diagnoseTiendanube(integracionId);
      if ("error" in d) {
        toast.error(d.error);
        return;
      }
      if (d.errors.length) {
        toast.error(d.errors.join(" · "));
      } else if (!d.ok) {
        toast.warning(
          `Revisar: faltan webhooks [${d.webhooksMissing.join(", ")}] · ${d.importableOrders}/${d.recentOrders} importables (7d)`,
        );
      } else {
        toast.success(
          `${d.storeName}: webhooks OK · ${d.importableOrders}/${d.recentOrders} pedidos importables (7d)`,
        );
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {plataforma === "TIENDANUBE" && (
        <Link
          href={`/admin/integraciones/tiendanube/${integracionId}`}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "min-h-9",
          )}
        >
          <Activity className="mr-1 size-3.5" />
          Actividad
        </Link>
      )}
      {plataforma === "MERCADOLIBRE" && (
        <Link
          href={`/admin/integraciones/mercadolibre/${integracionId}`}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "min-h-9",
          )}
        >
          <Activity className="mr-1 size-3.5" />
          Actividad
        </Link>
      )}
      {plataforma === "TIENDANUBE" && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending || !activa}
          className="min-h-9"
          onClick={runDiagnose}
        >
          <Stethoscope className="mr-1 size-3.5" />
          Diagnóstico
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={pending || !activa}
        className="min-h-9"
        onClick={() =>
          run(() => syncIntegracion(integracionId), "Sync 7 días")
        }
      >
        <RefreshCw className="mr-1 size-3.5" />
        Sync 7 días
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending || !activa}
        className="min-h-9"
        onClick={() =>
          run(
            () => reregisterWebhooks(integracionId),
            plataforma === "MERCADOLIBRE" ? "Conexión ML OK" : "Webhooks OK",
          )
        }
      >
        <Webhook className="mr-1 size-3.5" />
        {plataforma === "MERCADOLIBRE" ? "Probar ML" : "Webhooks"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        className="min-h-9"
        onClick={() =>
          run(
            () => toggleIntegracion(integracionId, !activa),
            activa ? "Integración pausada" : "Integración activa",
          )
        }
      >
        <Power className="mr-1 size-3.5" />
        {activa ? "Pausar" : "Activar"}
      </Button>
    </div>
  );
}
