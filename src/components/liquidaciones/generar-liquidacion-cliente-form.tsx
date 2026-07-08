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
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date();
  monthStart.setDate(1);

  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [desde, setDesde] = useState(monthStart.toISOString().slice(0, 10));
  const [hasta, setHasta] = useState(today);
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await generarLiquidacionCliente({
        clienteId,
        periodoDesde: desde,
        periodoHasta: hasta,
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Cliente</Label>
        <Select value={clienteId} onValueChange={(v) => v && setClienteId(v)}>
          <SelectTrigger className="h-10 w-full">
            <SelectValue placeholder="Elegir cliente" />
          </SelectTrigger>
          <SelectContent>
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="lc-desde">Desde</Label>
          <Input
            id="lc-desde"
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            required
            className="h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lc-hasta">Hasta</Label>
          <Input
            id="lc-hasta"
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            required
            className="h-10"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="lc-notas">Notas</Label>
        <Input
          id="lc-notas"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className="h-10"
        />
      </div>
      <Button type="submit" disabled={pending || !clienteId}>
        {pending ? "Generando..." : "Generar liquidación cliente"}
      </Button>
    </form>
  );
}
