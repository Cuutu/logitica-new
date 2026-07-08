"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  activateChoferPushFlow,
  shouldShowChoferPushPrompt,
} from "@/lib/chofer-push/flows";
import { markPushDismissedLocal } from "@/lib/chofer-push/client";

export function ChoferPushPrompt() {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void shouldShowChoferPushPrompt().then(setVisible);
  }, []);

  function dismiss() {
    markPushDismissedLocal();
    setVisible(false);
  }

  async function enable() {
    setLoading(true);
    try {
      const result = await activateChoferPushFlow();
      if ("error" in result) {
        toast.error(result.error);
        if (result.denied) dismiss();
        return;
      }
      toast.success("Avisos de ruta activados");
      setVisible(false);
    } finally {
      setLoading(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b bg-background/95 p-4 pt-safe backdrop-blur">
      <div className="mx-auto flex max-w-lg items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Avisos de ruta</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Te avisamos cuando te asignen paradas nuevas
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            size="sm"
            className="min-h-9"
            disabled={loading}
            onClick={enable}
          >
            <Bell className="mr-1 size-4" />
            Activar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={dismiss}
            aria-label="Cerrar"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
