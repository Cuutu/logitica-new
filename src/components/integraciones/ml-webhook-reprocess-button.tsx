"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { reprocessMercadolibreWebhook } from "@/app/admin/integraciones/actions";
import { RotateCcw } from "lucide-react";

export function MlWebhookReprocessButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="h-8 px-2"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const r = await reprocessMercadolibreWebhook(eventId);
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success("Evento reprocesado");
          router.refresh();
        });
      }}
    >
      <RotateCcw className={`size-3.5 ${pending ? "animate-spin" : ""}`} />
    </Button>
  );
}
