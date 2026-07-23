"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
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

export function EnviosFilters({ clientes }: { clientes: Cliente[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const estado = searchParams.get("estado") ?? "";
  const clienteId = searchParams.get("clienteId") ?? "";
  const q = searchParams.get("q") ?? "";

  const apply = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      startTransition(() => {
        router.push(`/admin/envios?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  function clearFilters() {
    startTransition(() => router.push("/admin/envios"));
  }

  const hasFilters = !!(estado || clienteId || q);

  const estadoItems = [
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
    <div className="space-y-3">
      <Input
        id="filtro-q"
        aria-label="Buscar envíos"
        placeholder="Código, nombre, dirección..."
        className="h-11 w-full bg-background"
        defaultValue={q}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            apply({ q: (e.target as HTMLInputElement).value });
          }
        }}
        onBlur={(e) => apply({ q: e.target.value })}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="filtro-estado" className="text-xs">
            Estado
          </Label>
          <Select
            value={estado || "all"}
            onValueChange={(v) => apply({ estado: !v || v === "all" ? "" : v })}
            items={estadoItems}
          >
            <SelectTrigger id="filtro-estado" className="w-full bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {(Object.keys(ESTADO_ENVIO_LABELS) as EstadoEnvio[]).map((e) => (
                <SelectItem key={e} value={e}>
                  {ESTADO_ENVIO_LABELS[e]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="filtro-cliente" className="text-xs">
            Cliente
          </Label>
          <Select
            value={clienteId || "all"}
            onValueChange={(v) =>
              apply({ clienteId: !v || v === "all" ? "" : v })
            }
            items={clienteItems}
          >
            <SelectTrigger id="filtro-cliente" className="w-full bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {clientes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-11 shrink-0"
            onClick={clearFilters}
            disabled={pending}
          >
            Limpiar
          </Button>
        ) : null}
      </div>
    </div>
  );
}
