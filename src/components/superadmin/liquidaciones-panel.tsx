"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { transitionLiquidacionPlatformAction } from "@/app/superadmin/liquidaciones/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatMoney } from "@/lib/liquidaciones/format";
import { formatDateAr } from "@/lib/timezone-ar";
import { cn } from "@/lib/utils";
import type { PlatformEstado } from "@/lib/superadmin/platform-billing";
import { SA_MENU_CLASS, SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";

export type LiquidacionRow = {
  id: string;
  logisticaId: string;
  logisticaNombre: string;
  logisticaSlug: string;
  periodoDesde: string;
  periodoHasta: string;
  cantidadEnvios: number;
  precioUnitario: number;
  importeTotal: number;
  estado: string;
  createdAt: string;
};

export type LiquidacionesKpis = {
  sinLiquidar: number;
  facturacionPendiente: number;
  emitidasPendientesPago: number;
  emitidasImporte: number;
  totalCobradoMes: number;
};

const PAGE_SIZE = 25;

const ESTADO_LABEL: Record<string, string> = {
  BORRADOR: "Borrador",
  EMITIDA: "Emitida",
  PAGADA: "Pagada",
  ANULADA: "Anulada",
};

function EstadoBadge({ estado }: { estado: string }) {
  const styles: Record<string, string> = {
    BORRADOR: "bg-muted text-muted-foreground ring-border",
    EMITIDA: "bg-amber-50 text-amber-800 ring-amber-600/20",
    PAGADA: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    ANULADA: "bg-red-50 text-red-700 ring-red-600/15",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        styles[estado] ?? styles.BORRADOR,
      )}
    >
      {ESTADO_LABEL[estado] ?? estado}
    </span>
  );
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="sa-surface px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-muted-foreground/80">{hint}</p> : null}
    </div>
  );
}

function shortId(id: string) {
  return id.slice(0, 8);
}

export function LiquidacionesPanel({
  kpis,
  rows,
  loadError,
}: {
  kpis: LiquidacionesKpis;
  rows: LiquidacionRow[];
  loadError?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<string>("todas");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [sort, setSort] = useState<"recientes" | "importe" | "pedidos">("recientes");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtersActive =
    q.trim() !== "" ||
    estado !== "todas" ||
    desde !== "" ||
    hasta !== "" ||
    sort !== "recientes";

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    let list = rows.filter((r) => {
      if (estado !== "todas" && r.estado !== estado) return false;
      const created = new Date(r.createdAt).getTime();
      if (desde) {
        const gte = new Date(`${desde}T00:00:00-03:00`).getTime();
        if (created < gte) return false;
      }
      if (hasta) {
        const [y, m, d] = hasta.split("-").map(Number);
        const nd = new Date(Date.UTC(y!, m! - 1, d! + 1));
        const endKey = `${nd.getUTCFullYear()}-${String(nd.getUTCMonth() + 1).padStart(2, "0")}-${String(nd.getUTCDate()).padStart(2, "0")}`;
        const ltMs = new Date(`${endKey}T00:00:00-03:00`).getTime();
        if (created >= ltMs) return false;
      }
      if (!query) return true;
      return (
        r.logisticaNombre.toLowerCase().includes(query) ||
        r.logisticaSlug.toLowerCase().includes(query) ||
        r.id.toLowerCase().includes(query)
      );
    });

    list = [...list].sort((a, b) => {
      if (sort === "importe") return b.importeTotal - a.importeTotal;
      if (sort === "pedidos") return b.cantidadEnvios - a.cantidadEnvios;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [rows, q, estado, desde, hasta, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function clearFilters() {
    setQ("");
    setEstado("todas");
    setDesde("");
    setHasta("");
    setSort("recientes");
    setPage(1);
  }

  function doTransition(id: string, to: PlatformEstado, confirmMsg: string) {
    if (!window.confirm(confirmMsg)) return;
    startTransition(async () => {
      const res = await transitionLiquidacionPlatformAction({ id, to });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        to === "EMITIDA"
          ? "Liquidación emitida"
          : to === "PAGADA"
            ? "Liquidación marcada como pagada"
            : "Liquidación anulada",
      );
      router.refresh();
    });
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 sa-surface px-6 py-16 text-center">
        <AlertCircle className="size-8 text-destructive" />
        <p className="font-medium">No se pudieron cargar las liquidaciones</p>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button type="button" onClick={() => router.refresh()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const filtersBlock = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="flex flex-col gap-1 text-xs font-medium text-white/50">
        Estado
        <select
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value);
            setPage(1);
          }}
          className={cn(SA_FIELD_CLASS, "w-full")}
        >
          <option value="todas">Todas</option>
          <option value="BORRADOR">Borrador</option>
          <option value="EMITIDA">Emitida</option>
          <option value="PAGADA">Pagada</option>
          <option value="ANULADA">Anulada</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-white/50">
        Creada desde
        <Input
          type="date"
          value={desde}
          onChange={(e) => {
            setDesde(e.target.value);
            setPage(1);
          }}
          className={cn(SA_FIELD_CLASS, "w-full")}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-white/50">
        Creada hasta
        <Input
          type="date"
          value={hasta}
          onChange={(e) => {
            setHasta(e.target.value);
            setPage(1);
          }}
          className={cn(SA_FIELD_CLASS, "w-full")}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-white/50">
        Orden
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className={cn(SA_FIELD_CLASS, "w-full")}
        >
          <option value="recientes">Más recientes</option>
          <option value="importe">Mayor importe</option>
          <option value="pedidos">Más pedidos</option>
        </select>
      </label>
    </div>
  );

  return (
    <div className={cn("space-y-5", pending && "opacity-90")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Liquidaciones</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Cobro TUKIT a logísticas según el precio de cada una.
          </p>
        </div>
        <Button render={<Link href="/superadmin/liquidaciones/nueva" />}>
          <Plus className="size-4" />
          Nueva liquidación
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Pedidos sin liquidar" value={String(kpis.sinLiquidar)} />
        <KpiCard
          label="Facturación pendiente"
          value={formatMoney(kpis.facturacionPendiente)}
        />
        <KpiCard
          label="Emitidas pendientes de pago"
          value={String(kpis.emitidasPendientesPago)}
          hint={
            kpis.emitidasImporte > 0
              ? formatMoney(kpis.emitidasImporte)
              : undefined
          }
        />
        <KpiCard
          label="Total cobrado este mes"
          value={formatMoney(kpis.totalCobradoMes)}
        />
      </div>

      <div className="space-y-3 sa-surface p-3 md:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por logística o ID…"
              className={cn(SA_FIELD_CLASS, "w-full pl-9")}
              aria-label="Buscar liquidaciones"
            />
          </div>
          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium md:hidden">
              <SlidersHorizontal className="size-3.5" />
              Filtros
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl p-4">
              <SheetHeader className="mb-3 text-left">
                <SheetTitle>Filtros</SheetTitle>
              </SheetHeader>
              {filtersBlock}
            </SheetContent>
          </Sheet>
          {filtersActive ? (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <X className="size-3.5" />
              Limpiar
            </Button>
          ) : null}
        </div>
        <div className="hidden md:block">{filtersBlock}</div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <FileText className="size-8 text-muted-foreground/50" />
            <p className="font-medium">Todavía no hay liquidaciones</p>
            <p className="text-sm text-muted-foreground">
              Generá la primera desde pedidos entregados sin liquidar.
            </p>
            <Button render={<Link href="/superadmin/liquidaciones/nueva" />}>
              Nueva liquidación
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="font-medium">Sin resultados</p>
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>ID</TableHead>
                    <TableHead>Logística</TableHead>
                    <TableHead>Período</TableHead>
                    <TableHead className="text-right">Pedidos</TableHead>
                    <TableHead className="text-right">P. unit.</TableHead>
                    <TableHead className="text-right">Importe</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Creada</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageRows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
                      tabIndex={0}
                      role="link"
                      onClick={() =>
                        router.push(`/superadmin/liquidaciones/${row.id}`)
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/superadmin/liquidaciones/${row.id}`);
                        }
                      }}
                    >
                      <TableCell className="font-mono text-xs">
                        {shortId(row.id)}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{row.logisticaNombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.logisticaSlug}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateAr(new Date(row.periodoDesde))} –{" "}
                        {formatDateAr(new Date(row.periodoHasta))}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.cantidadEnvios}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.precioUnitario)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(row.importeTotal)}
                      </TableCell>
                      <TableCell>
                        <EstadoBadge estado={row.estado} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateAr(new Date(row.createdAt))}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <RowMenu row={row} onTransition={doTransition} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-2 md:hidden">
              {pageRows.map((row) => (
                <div
                  key={row.id}
                  role="link"
                  tabIndex={0}
                  className="cursor-pointer rounded-lg border p-3"
                  onClick={() =>
                    router.push(`/superadmin/liquidaciones/${row.id}`)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/superadmin/liquidaciones/${row.id}`);
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{row.logisticaNombre}</p>
                        <EstadoBadge estado={row.estado} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {shortId(row.id)} · {row.cantidadEnvios} pedidos
                      </p>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <RowMenu row={row} onTransition={doTransition} />
                    </div>
                  </div>
                  <p className="mt-2 text-lg font-semibold tabular-nums">
                    {formatMoney(row.importeTotal)}
                  </p>
                </div>
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <p className="text-muted-foreground">
                  {filtered.length} · pág. {safePage}/{totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function RowMenu({
  row,
  onTransition,
}: {
  row: LiquidacionRow;
  onTransition: (id: string, to: PlatformEstado, msg: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Acciones"
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={SA_MENU_CLASS}>
        <DropdownMenuItem
          onClick={() => {
            window.location.href = `/superadmin/liquidaciones/${row.id}`;
          }}
        >
          Ver detalle
        </DropdownMenuItem>
        {row.estado === "BORRADOR" ? (
          <DropdownMenuItem
            onClick={() =>
              onTransition(
                row.id,
                "EMITIDA",
                `¿Emitir liquidación de ${row.logisticaNombre}?`,
              )
            }
          >
            Emitir
          </DropdownMenuItem>
        ) : null}
        {row.estado === "EMITIDA" ? (
          <DropdownMenuItem
            onClick={() =>
              onTransition(
                row.id,
                "PAGADA",
                `¿Marcar como pagada la liquidación de ${row.logisticaNombre}?`,
              )
            }
          >
            Marcar como pagada
          </DropdownMenuItem>
        ) : null}
        {row.estado === "BORRADOR" || row.estado === "EMITIDA" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() =>
                onTransition(
                  row.id,
                  "ANULADA",
                  `¿Anular liquidación de ${row.logisticaNombre}? Los pedidos vuelven a quedar disponibles.`,
                )
              }
            >
              Anular
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
