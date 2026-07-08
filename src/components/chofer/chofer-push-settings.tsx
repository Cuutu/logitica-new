"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { unsubscribeChoferPush } from "@/app/chofer/actions";
import { activateChoferPushFlow } from "@/lib/chofer-push/flows";
import {
  clearPushSubscribedLocal,
  getChoferPushUiState,
  unsubscribeBrowserPush,
  type ChoferPushUiState,
} from "@/lib/chofer-push/client";

const stateCopy: Record<
  ChoferPushUiState,
  { title: string; description: string; icon: typeof Bell }
> = {
  unsupported: {
    title: "No compatible",
    description: "Este navegador no soporta notificaciones push.",
    icon: BellOff,
  },
  not_configured: {
    title: "No disponible",
    description: "El operador aún no configuró avisos push en el servidor.",
    icon: BellOff,
  },
  denied: {
    title: "Bloqueadas",
    description:
      "Habilitá notificaciones para Reparto en ajustes del navegador o del sistema.",
    icon: BellOff,
  },
  inactive: {
    title: "Desactivadas",
    description: "Activá avisos para enterarte cuando te asignen paradas.",
    icon: Bell,
  },
  active: {
    title: "Activas",
    description: "Recibís aviso cuando te asignen una ruta o paradas nuevas.",
    icon: BellRing,
  },
};

export function ChoferPushSettings() {
  const [state, setState] = useState<ChoferPushUiState | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setState(await getChoferPushUiState());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function activate() {
    setLoading(true);
    try {
      const result = await activateChoferPushFlow();
      if ("error" in result) {
        toast.error(result.error);
        await refresh();
        return;
      }
      toast.success("Avisos activados");
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  async function deactivate() {
    setLoading(true);
    try {
      const { endpoint } = await unsubscribeBrowserPush();
      await unsubscribeChoferPush(endpoint ?? undefined);
      clearPushSubscribedLocal();
      toast.message("Avisos desactivados");
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!state) {
    return (
      <div className="surface-card flex items-center justify-center p-8">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const copy = stateCopy[state];
  const Icon = copy.icon;
  const canActivate = state === "inactive" || state === "denied";

  return (
    <section className="surface-card space-y-4 p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold">{copy.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{copy.description}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {canActivate && (
          <Button
            type="button"
            className="min-h-10"
            disabled={loading}
            onClick={activate}
          >
            {loading ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <Bell className="mr-1.5 size-4" />
            )}
            {state === "denied" ? "Reintentar" : "Activar avisos"}
          </Button>
        )}
        {state === "active" && (
          <Button
            type="button"
            variant="outline"
            className="min-h-10"
            disabled={loading}
            onClick={deactivate}
          >
            <BellOff className="mr-1.5 size-4" />
            Desactivar
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-10"
          disabled={loading}
          onClick={() => void refresh()}
        >
          Actualizar estado
        </Button>
      </div>

      {state === "denied" && (
        <p className="text-xs text-muted-foreground">
          En Chrome/Android: candado en la barra → Notificaciones → Permitir. En
          iPhone: Ajustes → Reparto → Notificaciones.
        </p>
      )}
    </section>
  );
}
