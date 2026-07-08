"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { duplicarRuta } from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

export function DuplicarRutaButton({ rutaId }: { rutaId: string }) {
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
            const result = await duplicarRuta(rutaId);
            if ("error" in result && result.error) {
              toast.error(result.error);
              return;
            }
            toast.success("Ruta duplicada con envíos pendientes");
            router.push(`/admin/rutas/${result.rutaId}`);
          })
        }
      >
        <Copy className="size-3.5" />
        {pending ? "Duplicando..." : "Duplicar ruta"}
      </Button>
    </AdminWriteOnly>
  );
}
