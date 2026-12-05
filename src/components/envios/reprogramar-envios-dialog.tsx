"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import { reprogramarEnvios } from "@/app/admin/envios/actions";
import {
  CHOFER_ANTERIOR,
  choferSugerido,
  etiquetaDiaCorta,
  fechaKeyParaDia,
  type ChoferAnterior,
  type DiaReprogramacion,
} from "@/lib/asignacion/reprogramar";
import { cn } from "@/lib/utils";

type ChoferOption = { id: string; nombre: string };

export type ReprogramarTarget = {
  id: string;
  choferAnterior: ChoferAnterior | null;
};

type Props = {
  envios: ReprogramarTarget[];
  choferes: ChoferOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
  /** Texto bajo el título (ej. destinatario cuando es uno solo). */
  descripcion?: string;
};

export function ReprogramarEnviosDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {/* Montado solo abierto: el estado arranca de cero en cada apertura. */}
      {props.open ? <ReprogramarForm {...props} /> : null}
    </Dialog>
  );
}

function ReprogramarForm({
  envios,
  choferes,
  onOpenChange,
  onDone,
  descripcion,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const activos = useMemo(
    () => new Set(choferes.map((c) => c.id)),
    [choferes],
  );
  const nombreChofer = useMemo(
    () => new Map(choferes.map((c) => [c.id, c.nombre])),
    [choferes],
  );
  const conAnterior = envios.map((e) => ({
    choferAnteriorId:
      e.choferAnterior && activos.has(e.choferAnterior.id)
        ? e.choferAnterior.id
        : null,
  }));
  const hayAnterior = conAnterior.some((e) => e.choferAnteriorId);

  const [choferId, setChoferId] = useState(() =>
    choferSugerido(conAnterior, activos),
  );
  const [fallbackChoferId, setFallbackChoferId] = useState("");
  const [dia, setDia] = useState<DiaReprogramacion>("hoy");

  const hoyKey = fechaKeyParaDia("hoy");
  const mananaKey = fechaKeyParaDia("manana");

  const usaAnterior = choferId === CHOFER_ANTERIOR;
  const sinAnterior = conAnterior.filter((e) => !e.choferAnteriorId).length;

  const desglose = useMemo(() => {
    if (!usaAnterior) return [];
    const m = new Map<string, number>();
    for (const e of conAnterior) {
      if (e.choferAnteriorId) {
        m.set(e.choferAnteriorId, (m.get(e.choferAnteriorId) ?? 0) + 1);
      }
    }
    return [...m.entries()].map(
      ([id, n]) => `${nombreChofer.get(id) ?? "Chofer"} (${n})`,
    );
  }, [usaAnterior, conAnterior, nombreChofer]);

  const choferItems = [
    ...(hayAnterior && envios.length > 1
      ? [{ value: CHOFER_ANTERIOR, label: "El chofer anterior de cada envío" }]
      : []),
    ...choferes.map((c) => {
      const esAnterior =
        conAnterior.length > 0 &&
        conAnterior.every((e) => e.choferAnteriorId === c.id);
      return {
        value: c.id,
        label: esAnterior ? `${c.nombre} (chofer anterior)` : c.nombre,
      };
    }),
  ];
  const fallbackItems = choferes.map((c) => ({ value: c.id, label: c.nombre }));

  const puedeConfirmar =
    !!choferId && (!usaAnterior || sinAnterior === 0 || !!fallbackChoferId);

  function confirmar() {
    if (!puedeConfirmar) return;
    startTransition(async () => {
      const result = await reprogramarEnvios({
        envioIds: envios.map((e) => e.id),
        choferId,
        fallbackChoferId: usaAnterior ? fallbackChoferId || null : null,
        dia,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      const cuando = dia === "hoy" ? "hoy" : `mañana (${etiquetaDiaCorta(mananaKey)})`;
      const quien = result.rutas.map((r) => r.choferNombre).join(", ");
      toast.success(
        `${result.count === 1 ? "Reprogramado" : `${result.count} envíos reprogramados`} para ${cuando} → ${quien}`,
      );
      onOpenChange(false);
      onDone?.();
      router.refresh();
    });
  }

  const n = envios.length;

  return (
    <FormDialogContent
      icon={<RotateCcw />}
      title={n === 1 ? "Reprogramar entrega" : `Reprogramar ${n} envíos`}
      description={
        descripcion ??
        "Elegí chofer y día para el nuevo intento. Se suman a la ruta de ese chofer para ese día (si no tiene, se crea una ruta planificada)."
      }
    >
      <FormDialogBody>
        {choferes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay choferes activos.</p>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="reprogramar-chofer">Chofer</Label>
              <Select
                value={choferId || null}
                onValueChange={(v) => setChoferId(v ?? "")}
                items={choferItems}
              >
                <SelectTrigger id="reprogramar-chofer" className="h-11 w-full">
                  <SelectValue placeholder="Elegir chofer" />
                </SelectTrigger>
                <SelectContent>
                  {choferItems.map((c) => (
                    <SelectItem key={c.value} value={c.value} label={c.label}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {usaAnterior && desglose.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Vuelven con: {desglose.join(", ")}
                </p>
              ) : null}
              {!hayAnterior ? (
                <p className="text-xs text-muted-foreground">
                  {n === 1
                    ? "No encontramos el chofer de la ruta anterior: elegí uno."
                    : "Ninguno tiene chofer anterior activo: elegí uno."}
                </p>
              ) : null}
            </div>

            {usaAnterior && sinAnterior > 0 ? (
              <div className="space-y-2">
                <Label htmlFor="reprogramar-fallback">
                  {sinAnterior === 1
                    ? "1 envío no tiene chofer anterior. Asignalo a:"
                    : `${sinAnterior} envíos no tienen chofer anterior. Asignalos a:`}
                </Label>
                <Select
                  value={fallbackChoferId || null}
                  onValueChange={(v) => setFallbackChoferId(v ?? "")}
                  items={fallbackItems}
                >
                  <SelectTrigger id="reprogramar-fallback" className="h-11 w-full">
                    <SelectValue placeholder="Elegir chofer" />
                  </SelectTrigger>
                  <SelectContent>
                    {fallbackItems.map((c) => (
                      <SelectItem key={c.value} value={c.value} label={c.label}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label>Día</Label>
              <div className="grid grid-cols-2 gap-2" role="radiogroup">
                {(
                  [
                    ["hoy", "Hoy", hoyKey],
                    ["manana", "Mañana", mananaKey],
                  ] as const
                ).map(([value, label, key]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={dia === value}
                    onClick={() => setDia(value)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-left transition-colors",
                      dia === value
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                        : "hover:bg-muted/40",
                    )}
                  >
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {etiquetaDiaCorta(key)}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {dia === "hoy"
                  ? "Se suma a la ruta de hoy del chofer (si ya salió, queda en camino)."
                  : "Queda en una ruta planificada para mañana; el chofer la ve mañana."}
              </p>
            </div>
          </>
        )}
      </FormDialogBody>
      <FormDialogActions>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={pending || !puedeConfirmar || choferes.length === 0}
          onClick={confirmar}
          className="min-w-[140px]"
        >
          {pending ? "Reprogramando..." : "Reprogramar"}
        </Button>
      </FormDialogActions>
    </FormDialogContent>
  );
}
