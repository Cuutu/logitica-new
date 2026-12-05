"use client";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { enviarPedidosClienteALogistica } from "@/app/cliente/actions";
import { ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { PackageCheck, Send, Truck } from "lucide-react";

export type PedidoBandejaRow = {
  id: string;
  plataforma: string;
  externalId: string;
  externalOrderNumber: string | null;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  createdAt: Date | string;
  integracion: { storeName: string | null; storeId: string };
};

function formatWhen(d: Date | string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

/** Pedidos por llamada: cada uno se geocodifica, lotes chicos evitan timeouts. */
const LOTE = 20;

type ResultadoEnvio = {
  enviados: number;
  yaExistian: number;
  fallos: string[];
};

function orderLabel(p: PedidoBandejaRow) {
  if (p.externalOrderNumber) return `#${p.externalOrderNumber}`;
  return `#${p.externalId}`;
}

export function ClientePedidosBandeja({
  pedidos,
}: {
  pedidos: PedidoBandejaRow[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  const selectedIds = useMemo(() => [...selected], [selected]);
  const allSelected = pedidos.length > 0 && selected.size === pedidos.length;

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(pedidos.map((p) => p.id)) : new Set());
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const [confirmAllOpen, setConfirmAllOpen] = useState(false);
  const [progreso, setProgreso] = useState<{ hechos: number; total: number } | null>(
    null,
  );
  const [fallos, setFallos] = useState<string[]>([]);

  /** Manda en lotes; junta los fallos para informarlos uno por uno. */
  async function enviarEnLotes(ids: string[]): Promise<ResultadoEnvio> {
    const acc: ResultadoEnvio = { enviados: 0, yaExistian: 0, fallos: [] };
    for (let i = 0; i < ids.length; i += LOTE) {
      const lote = ids.slice(i, i + LOTE);
      try {
        const result = await enviarPedidosClienteALogistica(lote);
        acc.enviados += result.created ?? 0;
        acc.yaExistian += result.skipped ?? 0;
        const errs = result.errors?.length
          ? result.errors
          : result.error
            ? [result.error]
            : [];
        acc.fallos.push(...errs);
      } catch {
        acc.fallos.push(
          `No se pudieron mandar ${lote.length} pedido${lote.length === 1 ? "" : "s"} (error de conexión). Probá de nuevo.`,
        );
      }
      if (ids.length > LOTE) {
        setProgreso({ hechos: Math.min(i + LOTE, ids.length), total: ids.length });
      }
    }
    return acc;
  }

  function enviar(ids: string[]) {
    if (!ids.length) {
      toast.error("Seleccioná al menos un pedido");
      return;
    }
    setFallos([]);
    startTransition(async () => {
      const r = await enviarEnLotes(ids);
      setProgreso(null);
      const parts = [
        r.enviados ? `${r.enviados} enviado${r.enviados === 1 ? "" : "s"}` : null,
        r.yaExistian ? `${r.yaExistian} ya existían` : null,
      ].filter(Boolean);
      if (parts.length) toast.success(parts.join(" · "));
      if (r.fallos.length) {
        toast.error(
          `${r.fallos.length} pedido${r.fallos.length === 1 ? "" : "s"} no se pudo mandar`,
        );
        setFallos(r.fallos);
      } else if (!parts.length) {
        toast.success("Listo");
      }
      setSelected(new Set());
      setConfirmAllOpen(false);
      router.refresh();
    });
  }

  const fallosPanel =
    fallos.length > 0 ? (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="font-medium text-destructive">
            No se pudieron mandar {fallos.length} pedido
            {fallos.length === 1 ? "" : "s"}:
          </p>
          <button
            type="button"
            onClick={() => setFallos([])}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Cerrar
          </button>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-foreground/90">
          {fallos.map((f, i) => (
            <li key={`${i}-${f}`}>{f}</li>
          ))}
        </ul>
      </div>
    ) : null;

  if (pedidos.length === 0) {
    return (
      <section className="space-y-3">
        <div className="px-0.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Bandeja
          </p>
          <h2 className="text-base font-semibold tracking-tight">
            Pedidos para logística
          </h2>
        </div>
        {fallosPanel}
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/80 bg-card/20 px-6 py-10 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/30">
            <PackageCheck className="size-5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium">Nada pendiente</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Cuando entren pedidos de tu tienda, aparecen acá. Elegís cuáles
            mandar a la logística.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Bandeja
          </p>
          <h2 className="text-base font-semibold tracking-tight">
            Pedidos para logística
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {pedidos.length} pendiente{pedidos.length === 1 ? "" : "s"} — marcá
            uno o varios
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl gap-2"
            disabled={pending || selectedIds.length === 0}
            onClick={() => enviar(selectedIds)}
          >
            <Truck className="size-4 opacity-90" />
            Enviar seleccionados
            {selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
          </Button>
          <Dialog open={confirmAllOpen} onOpenChange={(o) => !pending && setConfirmAllOpen(o)}>
            <DialogTrigger
              disabled={pending}
              className={cn(buttonVariants(), "h-10 gap-2 rounded-xl")}
            >
              <Send className="size-4 opacity-90" />
              Enviar todos ({pedidos.length})
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  ¿Mandar {pedidos.length === 1 ? "el pedido" : `los ${pedidos.length} pedidos`} a la logística?
                </DialogTitle>
                <DialogDescription>
                  Se crea un envío por cada pedido de la bandeja y la logística los
                  ve para asignarlos. Si alguno falla, te mostramos cuál y por qué.
                </DialogDescription>
              </DialogHeader>
              {progreso ? (
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  Enviando {progreso.hechos} de {progreso.total}…
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => setConfirmAllOpen(false)}
                >
                  Volver
                </Button>
                <Button
                  type="button"
                  disabled={pending}
                  onClick={() => enviar(pedidos.map((p) => p.id))}
                >
                  {pending ? "Enviando…" : "Enviar todos"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {progreso && !confirmAllOpen ? (
        <p className="px-0.5 text-sm text-muted-foreground" aria-live="polite">
          Enviando {progreso.hechos} de {progreso.total}…
        </p>
      ) : null}
      {fallosPanel}

      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/30 shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 pl-4">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(v) => toggleAll(Boolean(v))}
                  aria-label="Seleccionar todos"
                />
              </TableHead>
              <TableHead>Pedido</TableHead>
              <TableHead className="hidden sm:table-cell">Destino</TableHead>
              <TableHead className="hidden md:table-cell">Tienda</TableHead>
              <TableHead className="w-[1%] text-right pr-4">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pedidos.map((p) => {
              const checked = selected.has(p.id);
              const logo =
                p.plataforma === "TIENDANUBE"
                  ? "/brand/tiendanube-icon.png"
                  : "/brand/mercadolibre-mark.png";
              const platformLabel =
                ENVIO_ORIGEN_LABELS[
                  p.plataforma as keyof typeof ENVIO_ORIGEN_LABELS
                ] ?? p.plataforma;

              return (
                <TableRow
                  key={p.id}
                  data-state={checked ? "selected" : undefined}
                  className={cn(checked && "bg-muted/40")}
                >
                  <TableCell className="pl-4 align-middle">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => toggleOne(p.id, Boolean(v))}
                      aria-label={`Seleccionar ${orderLabel(p)}`}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background/70">
                        <Image
                          src={logo}
                          alt=""
                          width={18}
                          height={18}
                          className="size-4 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium tabular-nums">
                            {orderLabel(p)}
                          </span>
                          <Badge
                            variant="secondary"
                            className="h-5 px-1.5 text-[10px]"
                          >
                            {platformLabel}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatWhen(p.createdAt)}
                        </p>
                        <p className="mt-1 text-sm sm:hidden">
                          <span className="font-medium">{p.destinatario}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground line-clamp-2">
                            {p.direccion}
                          </span>
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden align-top sm:table-cell">
                    <p className="font-medium leading-snug">{p.destinatario}</p>
                    <p className="mt-0.5 max-w-xs text-xs text-muted-foreground line-clamp-2">
                      {p.direccion}
                    </p>
                    {p.telefono ? (
                      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                        {p.telefono}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="hidden align-top text-sm text-muted-foreground md:table-cell">
                    {p.integracion.storeName ?? p.integracion.storeId}
                  </TableCell>
                  <TableCell className="pr-4 text-right align-middle">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg gap-1.5"
                      disabled={pending}
                      onClick={() => enviar([p.id])}
                    >
                      <Send className="size-3.5" />
                      Enviar
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
