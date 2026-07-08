"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { upsertTarifaChofer } from "@/app/admin/liquidaciones/actions";

type TarifaRow = {
  choferId: string;
  nombre: string;
  montoPorEntrega: number;
  montoPorRuta: number;
};

export function TarifasChoferTable({ rows }: { rows: TarifaRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function save(row: TarifaRow, montoEntrega: string, montoRuta: string) {
    startTransition(async () => {
      const result = await upsertTarifaChofer({
        choferId: row.choferId,
        montoPorEntrega: parseFloat(montoEntrega) || 0,
        montoPorRuta: parseFloat(montoRuta) || 0,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(`Tarifa ${row.nombre} guardada`);
      router.refresh();
    });
  }

  return (
    <div className="divide-y">
      {rows.map((row) => (
        <TarifaRowForm
          key={row.choferId}
          row={row}
          pending={pending}
          onSave={save}
        />
      ))}
    </div>
  );
}

function TarifaRowForm({
  row,
  pending,
  onSave,
}: {
  row: TarifaRow;
  pending: boolean;
  onSave: (row: TarifaRow, entrega: string, ruta: string) => void;
}) {
  const [entrega, setEntrega] = useState(String(row.montoPorEntrega || ""));
  const [ruta, setRuta] = useState(String(row.montoPorRuta || ""));

  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_120px_120px_auto] sm:items-end">
      <div>
        <p className="font-medium">{row.nombre}</p>
        <p className="text-xs text-muted-foreground">$ por entrega + bonus ruta</p>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">$/entrega</Label>
        <Input
          type="number"
          min={0}
          step={100}
          value={entrega}
          onChange={(e) => setEntrega(e.target.value)}
          className="min-h-9"
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">$/ruta</Label>
        <Input
          type="number"
          min={0}
          step={100}
          value={ruta}
          onChange={(e) => setRuta(e.target.value)}
          className="min-h-9"
        />
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() => onSave(row, entrega, ruta)}
        className="min-h-9"
      >
        Guardar
      </Button>
    </div>
  );
}
