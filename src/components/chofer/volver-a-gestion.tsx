"use client";

import { useTransition } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { switchToGestionModeAction } from "@/app/admin/driver-mode-actions";
import { cn } from "@/lib/utils";

export function VolverAGestionButton({
  className,
}: {
  className?: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      className={cn("min-h-11 w-full gap-2", className)}
      onClick={() => {
        startTransition(async () => {
          try {
            await switchToGestionModeAction();
          } catch {
            // redirect() throws
          }
        });
      }}
    >
      <ArrowLeftRight className="size-4" />
      {pending ? "Volviendo…" : "Volver a gestión"}
    </Button>
  );
}
