"use client";

import Link from "next/link";
import { Tag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildEtiquetasPrintUrl } from "@/lib/etiquetas/urls";
import type { LabelFormatId, LabelOptions } from "@/lib/etiquetas/types";

type Props = {
  ids?: string[];
  rutaId?: string;
  label?: string;
  formato?: LabelFormatId;
  options?: LabelOptions;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm";
};

export function GenerarEtiquetasLink({
  ids,
  rutaId,
  label = "Etiquetas",
  formato = "10x10",
  options,
  variant = "outline",
  size = "sm",
}: Props) {
  const href = buildEtiquetasPrintUrl({
    ids,
    rutaId,
    formato,
    options,
  });

  return (
    <Link
      href={href}
      target="_blank"
      className={cn(buttonVariants({ variant, size }))}
    >
      <Tag className="mr-1 size-4" />
      {label}
    </Link>
  );
}
