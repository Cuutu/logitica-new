"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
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

type Cliente = { id: string; nombre: string };

export function EtiquetasFilters({ clientes }: { clientes: Cliente[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const estado = searchParams.get("estado") ?? "";
  const clienteId = searchParams.get("clienteId") ?? "";
  const fecha = searchParams.get("fecha") ?? "";
  const q = searchParams.get("q") ?? "";

  const apply = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      startTransition(() => {
        router.push(`/admin/etiquetas?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  function clearFilters() {
    startTransition(() => router.push("/admin/etiquetas"));
  }

  const vistaPorImprimir = !estado || estado === "pendientes";
  const hasFilters = !!(
    (estado && estado !== "pendientes") ||
    clienteId ||
    fecha ||
    q
  );

  const estadoItems = [
    { value: "pendientes", label: "Por imprimir" },
    { value: "all", label: "Todos" },
    ...(Object.keys(ESTADO_ENVIO_LABELS) as EstadoEnvio[]).map((e) => ({
      value: e,
      label: ESTADO_ENVIO_LABELS[e],
    })),
  ];

  const clienteItems = [
    { value: "all", label: "Todos" },
    ...clientes.map((c) => ({ value: c.id, label: c.nombre })),
  ];

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Filter className="size-4" />
        Filtros
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="etiq-q" className="text-xs">
          Buscar
        </Label>
        <Input
          id="etiq-q"
          placeholder="Código, nombre, dirección..."
          className="w-[220px] bg-background"
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              apply({ q: (e.target as HTMLInputElement).value });
            }
          }}
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Estado</Label>
        <Select
          value={vistaPorImprimir ? "pendientes" : estado}
          onValueChange={(v) => {
            if (!v || v === "pendientes") apply({ estado: "" });
            else apply({ estado: v });
          }}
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

      <div className="space-y-1.5">
        <Label className="text-xs">Cliente</Label>
        <Select
          value={clienteId || "all"}
          onValueChange={(v) =>
            apply({ clienteId: v === "all" ? "" : (v ?? "") })
          }
          items={clienteItems}
        >
          <SelectTrigger className="w-[180px] bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {clienteItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="etiq-fecha" className="text-xs">
          Fecha carga
        </Label>
        <Input
          id="etiq-fecha"
          type="date"
          className="w-[160px] bg-background"
          value={fecha}
          onChange={(e) => apply({ fecha: e.target.value })}
        />
      </div>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          disabled={pending}
        >
          Limpiar
        </Button>
      )}
    </div>
  );
}
