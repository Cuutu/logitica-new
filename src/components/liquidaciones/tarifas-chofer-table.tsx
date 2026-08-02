"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { upsertTarifaChofer } from "@/app/admin/liquidaciones/actions";
import { formatMoney } from "@/lib/liquidaciones/format";
import { cn } from "@/lib/utils";

type TarifaRow = {
  choferId: string;
  nombre: string;
  montoPorEntrega: number;
  montoPorColecta: number;
};

export function TarifasChoferTable({
  rows,
  defaultOpen = false,
  focusChoferId = null,
}: {
  rows: TarifaRow[];
  defaultOpen?: boolean;
  focusChoferId?: string | null;
}) {
  const [sectionOpen, setSectionOpen] = useState(
    defaultOpen || Boolean(focusChoferId),
  );

  useEffect(() => {
    if (focusChoferId) setSectionOpen(true);
  }, [focusChoferId]);

  return (
    <div id="tarifas-chofer" className="surface-card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        aria-expanded={sectionOpen}
        onClick={() => setSectionOpen((v) => !v)}
      >
        <div className="min-w-0">
          <h2 className="font-semibold">Tarifas por chofer</h2>
          <p className="text-sm text-muted-foreground">
            {rows.length === 0
              ? "No hay choferes activos"
              : `$ por entrega + $ por colecta · ${rows.length} chofer${rows.length === 1 ? "" : "es"}`}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform",
            sectionOpen && "rotate-180",
          )}
        />
      </button>

      {sectionOpen ? (
        rows.length === 0 ? (
          <p className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
            No hay choferes activos.
          </p>
        ) : (
          <ul className="divide-y border-t">
            {rows.map((row) => (
              <ChoferTarifaItem
                key={row.choferId}
                row={row}
                defaultOpen={focusChoferId === row.choferId}
              />
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

function ChoferTarifaItem({
  row,
  defaultOpen = false,
}: {
  row: TarifaRow;
  defaultOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [pending, startTransition] = useTransition();
  const [entrega, setEntrega] = useState(String(row.montoPorEntrega || ""));
  const [colecta, setColecta] = useState(String(row.montoPorColecta || ""));

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  const hasTarifa = row.montoPorEntrega > 0 || row.montoPorColecta > 0;

  function save() {
    startTransition(async () => {
      const result = await upsertTarifaChofer({
        choferId: row.choferId,
        montoPorEntrega: parseFloat(entrega) || 0,
        montoPorColecta: parseFloat(colecta) || 0,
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
    <li id={`tarifa-${row.choferId}`}>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="min-w-0">
          <p className="font-medium">{row.nombre}</p>
          <p className="text-xs text-muted-foreground">
            {hasTarifa
              ? `${formatMoney(row.montoPorEntrega)}/entrega · ${formatMoney(row.montoPorColecta)}/colecta`
              : "Sin tarifa — tocá para configurar"}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="space-y-3 border-t bg-muted/20 px-4 py-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">$ por entrega</Label>
              <Input
                type="number"
                min={0}
                step={100}
                inputMode="decimal"
                value={entrega}
                onChange={(e) => setEntrega(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">$ por colecta</Label>
              <Input
                type="number"
                min={0}
                step={100}
                inputMode="decimal"
                value={colecta}
                onChange={(e) => setColecta(e.target.value)}
                className="h-11"
              />
            </div>
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending}
            onClick={save}
          >
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
