"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown } from "lucide-react";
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
import { saveClienteZonaTarifas } from "@/app/admin/liquidaciones/actions";
import { cn } from "@/lib/utils";

type Zona = { id: string; nombre: string };
type Cliente = {
  id: string;
  nombre: string;
  tarifaPorEnvio: number | null;
  tarifas: { zonaId: string; monto: number }[];
};

export function ClienteZonaTarifasPanel({
  clientes,
  zonas,
}: {
  clientes: Cliente[];
  zonas: Zona[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [pending, startTransition] = useTransition();

  const cliente = clientes.find((c) => c.id === clienteId);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    buildDraft(cliente, zonas),
  );

  function selectCliente(id: string) {
    setClienteId(id);
    setDraft(buildDraft(clientes.find((c) => c.id === id), zonas));
  }

  function save() {
    if (!clienteId) return;
    startTransition(async () => {
      const tarifas = zonas.map((z) => {
        const raw = draft[z.id]?.trim();
        if (!raw) return { zonaId: z.id, monto: null };
        const n = Number(raw.replace(",", "."));
        return {
          zonaId: z.id,
          monto: Number.isFinite(n) ? n : null,
        };
      });
      const result = await saveClienteZonaTarifas({ clienteId, tarifas });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Tarifas guardadas");
      router.refresh();
    });
  }

  const subtitle =
    zonas.length === 0
      ? "Creá cordones primero"
      : clientes.length === 0
        ? "No hay clientes"
        : "Precio especial por volumen/acuerdo";

  const selectItems = clientes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));

  return (
    <div className="surface-card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="min-w-0">
          <h2 className="font-semibold">Tarifas por cliente × cordón</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <ChevronDown
          className={cn(
            "mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="space-y-4 border-t px-4 py-4">
          {zonas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Creá cordones primero para cargar precios por zona.
            </p>
          ) : clientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay clientes.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Vacío = usa tarifa base del cliente
                {cliente?.tarifaPorEnvio != null
                  ? ` ($${cliente.tarifaPorEnvio})`
                  : " ($500)"}
                .
              </p>

              <div className="space-y-2">
                <Label>Cliente</Label>
                <Select
                  value={clienteId}
                  onValueChange={(v) => v && selectCliente(v)}
                  items={selectItems}
                >
                  <SelectTrigger className="h-11 w-full">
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

              <div className="space-y-3">
                {zonas.map((z) => (
                  <div key={z.id} className="flex items-center gap-3">
                    <Label className="w-28 shrink-0 text-sm">{z.nombre}</Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="100"
                      placeholder="—"
                      value={draft[z.id] ?? ""}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [z.id]: e.target.value }))
                      }
                      className="h-11"
                    />
                  </div>
                ))}
              </div>

              <Button
                type="button"
                className="h-12 w-full"
                disabled={pending || !clienteId}
                onClick={save}
              >
                {pending ? "Guardando..." : "Guardar tarifas"}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function buildDraft(
  cliente: Cliente | undefined,
  zonas: Zona[],
): Record<string, string> {
  const map = new Map(cliente?.tarifas.map((t) => [t.zonaId, t.monto]) ?? []);
  const out: Record<string, string> = {};
  for (const z of zonas) {
    const m = map.get(z.id);
    out[z.id] = m != null ? String(m) : "";
  }
  return out;
}
