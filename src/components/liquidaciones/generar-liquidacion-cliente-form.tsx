"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import { generarLiquidacionCliente } from "@/app/admin/liquidaciones/actions";

type ClienteOption = { id: string; nombre: string };

export function GenerarLiquidacionClienteForm({
  clientes,
}: {
  clientes: ClienteOption[];
}) {
  const router = useRouter();
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();

  const selectItems = clientes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clienteId) {
      toast.error("Elegí un cliente");
      return;
    }
    startTransition(async () => {
      const result = await generarLiquidacionCliente({
        clienteId,
        notas,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Liquidación cliente generada");
      router.refresh();
    });
  }

  if (clientes.length === 0) {
    return (
      <p className="rounded-xl bg-muted/40 px-3 py-4 text-sm text-muted-foreground">
        No hay clientes. Creá uno en Clientes primero.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="lc-cliente">Cliente</Label>
        <Select
          value={clienteId}
          onValueChange={(v) => v && setClienteId(v)}
          items={selectItems}
        >
          <SelectTrigger id="lc-cliente" className="h-11 w-full">
            <SelectValue placeholder="Elegir cliente" />
          </SelectTrigger>
          <SelectContent>
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id} label={c.nombre}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="lc-notas">Notas</Label>
        <Input
          id="lc-notas"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="Opcional"
          className="h-11"
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Incluye todos los envíos entregados sin liquidar y el saldo pendiente de
        liquidaciones anteriores.
      </p>

      <Button
        type="submit"
        disabled={pending || !clienteId}
        className="h-12 w-full"
      >
        {pending ? "Generando..." : "Generar liquidación"}
      </Button>
    </form>
  );
}
