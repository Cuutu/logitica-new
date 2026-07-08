"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";

type Props = {
  basePath: string;
  showDateRange?: boolean;
};

export function ClienteHistorialFilters({ basePath, showDateRange = true }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const estado = searchParams.get("estado") ?? "";
  const q = searchParams.get("q") ?? "";
  const desde = searchParams.get("desde") ?? "";
  const hasta = searchParams.get("hasta") ?? "";

  const apply = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      params.delete("page");
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`);
      });
    },
    [router, searchParams, basePath],
  );

  const estadoItems = [
    { value: "all", label: "Todos" },
    ...(Object.keys(ESTADO_ENVIO_LABELS) as EstadoEnvio[]).map((e) => ({
      value: e,
      label: ESTADO_ENVIO_LABELS[e],
    })),
  ];

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[180px] flex-1 space-y-1.5">
        <Label htmlFor="cliente-q" className="text-xs">
          Buscar
        </Label>
        <Input
          id="cliente-q"
          placeholder="Código, nombre, dirección..."
          className="bg-background"
          defaultValue={q}
          disabled={pending}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              apply({ q: (e.target as HTMLInputElement).value });
            }
          }}
        />
      </div>
      {showDateRange && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="desde" className="text-xs">
              Desde
            </Label>
            <Input
              id="desde"
              type="date"
              className="bg-background"
              defaultValue={desde}
              disabled={pending}
              onChange={(e) => apply({ desde: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hasta" className="text-xs">
              Hasta
            </Label>
            <Input
              id="hasta"
              type="date"
              className="bg-background"
              defaultValue={hasta}
              disabled={pending}
              onChange={(e) => apply({ hasta: e.target.value })}
            />
          </div>
        </>
      )}
      <div className="space-y-1.5">
        <Label className="text-xs">Estado</Label>
        <Select
          value={estado || "all"}
          onValueChange={(v) => apply({ estado: v === "all" ? "" : (v ?? "") })}
          items={estadoItems}
        >
          <SelectTrigger className="w-[160px] bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {estadoItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
