"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { finalizarRuta } from "@/app/admin/actions";

export function FinalizarRutaButton({ rutaId }: { rutaId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await finalizarRuta(rutaId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Ruta finalizada");
      router.refresh();
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? "..." : "Finalizar"}
    </Button>
  );
}
