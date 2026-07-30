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
import {
  DateRangePicker,
  formatYmdLocal,
} from "@/components/ui/date-range-picker";
import { generarLiquidacion } from "@/app/admin/liquidaciones/actions";

type Chofer = { id: string; nombre: string };

function weekRange() {
  const h = new Date();
  const day = h.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const lunes = new Date(h.getFullYear(), h.getMonth(), h.getDate() - diff);
  const domingo = new Date(
    lunes.getFullYear(),
    lunes.getMonth(),
    lunes.getDate() + 6,
  );
  return {
    desde: formatYmdLocal(lunes),
    hasta: formatYmdLocal(domingo),
  };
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
    if (!desde || !hasta) {
      toast.error("Elegí el período");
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

      <DateRangePicker
        id="liq-periodo"
        label="Período"
        desde={desde}
        hasta={hasta}
        disabled={pending}
        triggerClassName="h-11"
        onChange={({ desde: d, hasta: h }) => {
          setDesde(d);
          setHasta(h);
        }}
      />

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
        disabled={pending || !choferId || !desde || !hasta}
        className="h-12 w-full"
      >
        {pending ? "Generando..." : "Generar liquidación"}
      </Button>
    </form>
  );
}
