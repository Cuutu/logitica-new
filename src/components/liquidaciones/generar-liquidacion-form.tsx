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
import { generarLiquidacion } from "@/app/admin/liquidaciones/actions";

type Chofer = { id: string; nombre: string };

function weekRange() {
  const h = new Date();
  const day = h.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const lunes = new Date(h);
  lunes.setDate(h.getDate() - diff);
  const domingo = new Date(lunes);
  domingo.setDate(lunes.getDate() + 6);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { desde: fmt(lunes), hasta: fmt(domingo) };
}

export function GenerarLiquidacionForm({
  choferes,
}: {
  choferes: Chofer[];
}) {
  const router = useRouter();
  const range = weekRange();
  const [choferId, setChoferId] = useState(choferes[0]?.id ?? "");
  const [desde, setDesde] = useState(range.desde);
  const [hasta, setHasta] = useState(range.hasta);
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();

  const selectItems = choferes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!choferId) {
      toast.error("Elegí un chofer");
      return;
    }
    startTransition(async () => {
      const result = await generarLiquidacion({
        choferId,
        periodoDesde: desde,
        periodoHasta: hasta,
        notas,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Liquidación generada");
      router.refresh();
    });
  }

  if (choferes.length === 0) {
    return (
      <p className="rounded-xl bg-muted/40 px-3 py-4 text-sm text-muted-foreground">
        No hay choferes activos.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="liq-chofer">Chofer</Label>
        <Select
          value={choferId}
          onValueChange={(v) => v && setChoferId(v)}
          items={selectItems}
        >
          <SelectTrigger id="liq-chofer" className="h-11 w-full">
            <SelectValue placeholder="Elegir chofer" />
          </SelectTrigger>
          <SelectContent>
            {choferes.map((c) => (
              <SelectItem key={c.id} value={c.id} label={c.nombre}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="liq-desde">Desde</Label>
          <Input
            id="liq-desde"
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="liq-hasta">Hasta</Label>
          <Input
            id="liq-hasta"
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="liq-notas">Notas (opcional)</Label>
        <Input
          id="liq-notas"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="Semana 27, adelanto, etc."
          className="h-11"
        />
      </div>

      <Button
        type="submit"
        disabled={pending || !choferId}
        className="h-12 w-full"
      >
        {pending ? "Generando..." : "Generar liquidación"}
      </Button>
    </form>
  );
}
