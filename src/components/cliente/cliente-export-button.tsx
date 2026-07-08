"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSearchParams } from "next/navigation";

export function ClienteExportEnviosButton() {
  const searchParams = useSearchParams();
  const qs = searchParams.toString();
  const href = `/api/cliente/envios/export${qs ? `?${qs}` : ""}`;

  return (
    <Button type="button" variant="outline" size="sm" className="min-h-10" render={<Link href={href} />}>
      <Download className="mr-1.5 size-4" />
      Exportar CSV
    </Button>
  );
}
