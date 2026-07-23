"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reprogramarEnvioFallido } from "@/app/admin/envios/detail-actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

export function ReprogramarFallidoButton({ envioId }: { envioId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <AdminWriteOnly>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await reprogramarEnvioFallido(envioId);
            if ("error" in result && result.error) {
              toast.error(result.error);
              return;
            }
            toast.success("Envío reprogramado — quedó pendiente");
            router.refresh();
          })
        }
      >
        <RotateCcw className="size-3.5" />
        Reprogramar
      </Button>
    </AdminWriteOnly>
  );
}
