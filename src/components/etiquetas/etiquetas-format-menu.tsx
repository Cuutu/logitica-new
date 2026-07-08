"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Tag } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { buildEtiquetasPrintUrl } from "@/lib/etiquetas/urls";
import { LABEL_FORMATS } from "@/lib/etiquetas/types";

type Props = {
  envioId?: string;
  rutaId?: string;
  label?: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm";
};

export function EtiquetasFormatMenu({
  envioId,
  rutaId,
  label = "Etiquetas",
  variant = "outline",
  size = "sm",
}: Props) {
  const [downloading, setDownloading] = useState<string | null>(null);

  async function downloadPdf(formatId: string) {
    setDownloading(formatId);
    try {
      const res = await fetch("/api/admin/etiquetas/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: envioId ? [envioId] : undefined,
          rutaId,
          formato: formatId,
        }),
      });
      if (!res.ok) throw new Error("pdf");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `etiquetas-${formatId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  }

  const formats = Object.values(LABEL_FORMATS);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(buttonVariants({ variant, size }), "gap-1")}
      >
        <Tag className="size-4" />
        {label}
        <ChevronDown className="size-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {formats.map((f) => {
          const href = buildEtiquetasPrintUrl({
            ids: envioId ? [envioId] : undefined,
            rutaId,
            formato: f.id,
          });
          return (
            <div key={f.id} className="flex items-center gap-1 px-1 py-0.5">
              <Link
                href={href}
                target="_blank"
                className="flex flex-1 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
              >
                {f.label}
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={downloading === f.id}
                onClick={() => downloadPdf(f.id)}
              >
                PDF
              </Button>
            </div>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
