"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { syncTiendanubeEntregaManual } from "@/app/admin/integraciones/actions";

export function SyncTiendanubeEntregaButton({ envioId }: { envioId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={pending}
      className="min-h-9"
      onClick={() =>
        startTransition(async () => {
          const result = await syncTiendanubeEntregaManual(envioId);
          if ("error" in result) {
            toast.error(result.error);
            return;
          }
          toast.success(`Tiendanube actualizado (${result.method})`);
          router.refresh();
        })
      }
    >
      {pending ? "Sync TN..." : "Sync entrega TN"}
    </Button>
  );
}
