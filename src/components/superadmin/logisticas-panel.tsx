"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import {
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  X,
  Building2,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { toggleLogisticaActiva } from "@/app/superadmin/actions";
import { DeleteLogisticaDialog } from "@/components/superadmin/delete-logistica-dialog";
import { SaPageHeader, SA_MENU_CLASS, SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";

export type LogisticaPanelRow = {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  createdAt: string;
  adminEmail: string | null;
  adminNombre: string | null;
  clientes: number;
  choferes: number;
  entregadosEsteMes: number;
  precioPorEntrega: number;
  sinLiquidar: number;
  importePendiente: number;
  ultimaActividad: string;
};

export type LogisticasPanelKpis = {
  activas: number;
  entregadosEsteMes: number;
  sinLiquidar: number;
  facturacionPendiente: number;
};

type EstadoFilter = "todas" | "activas" | "inactivas";
type LiquidacionFilter = "todas" | "con_saldo" | "sin_saldo";
type SortKey = "recientes" | "actividad" | "entregados";

const PAGE_SIZE = 25;

function formatActividad(iso: string) {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: es });
  } catch {
    return "—";
  }
}

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="sa-surface px-4 py-3">
      <p className="text-xs font-medium text-white/50">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-[11px] text-white/40">{hint}</p>
      ) : null}
    </div>
  );
}

function EstadoBadge({ activa }: { activa: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        activa
          ? "bg-[rgba(5,186,117,0.12)] text-[#05ba75] ring-[#05ba75]/25"
          : "bg-white/5 text-white/45 ring-white/10",
      )}
    >
      {activa ? "Activa" : "Inactiva"}
    </span>
  );
}

function RowActions({
  row,
  onToggle,
  onDelete,
}: {
  row: LogisticaPanelRow;
  onToggle: (id: string, activa: boolean) => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="sa-touch size-11 text-white/60"
            aria-label={`Acciones de ${row.nombre}`}
            onClick={(e) => e.stopPropagation()}
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={SA_MENU_CLASS}>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            window.location.href = `/superadmin/logisticas/${row.id}`;
          }}
        >
          Ver detalle
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            window.location.href = `/superadmin/logisticas/${row.id}#editar`;
          }}
        >
          Editar
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            window.location.href = `/superadmin/logisticas/${row.id}#pricing`;
          }}
        >
          Pricing
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            window.location.href = `/superadmin/liquidaciones/nueva?logisticaId=${row.id}`;
          }}
        >
          Generar liquidación
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            window.location.href = `/superadmin/liquidaciones?q=${encodeURIComponent(row.nombre)}`;
          }}
        >
          Ver liquidaciones
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            const next = !row.activa;
            const ok = window.confirm(
              next
                ? `¿Activar la logística «${row.nombre}»?`
                : `¿Desactivar la logística «${row.nombre}»? Los usuarios de esa logística quedarán inactivos.`,
            );
            if (!ok) return;
            onToggle(row.id, next);
          }}
        >
          {row.activa ? "Desactivar" : "Activar"}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="size-4" />
          Eliminar logística
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-white/50">
      {label}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={SA_FIELD_CLASS}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LogisticasPanel({
  kpis,
  rows,
  loadError,
}: {
  kpis: LogisticasPanelKpis;
  rows: LogisticaPanelRow[];
  loadError?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<EstadoFilter>("todas");
  const [liquidacion, setLiquidacion] = useState<LiquidacionFilter>("todas");
  const [sort, setSort] = useState<SortKey>("recientes");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    nombre: string;
  } | null>(null);

  const filtersActive =
    q.trim() !== "" ||
    estado !== "todas" ||
    liquidacion !== "todas" ||
    sort !== "recientes";

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    let list = rows.filter((r) => {
      if (estado === "activas" && !r.activa) return false;
      if (estado === "inactivas" && r.activa) return false;

      if (liquidacion === "con_saldo") {
        if (r.sinLiquidar <= 0) return false;
      }
      if (liquidacion === "sin_saldo") {
        if (r.sinLiquidar !== 0) return false;
      }

      if (!query) return true;
      return (
        r.nombre.toLowerCase().includes(query) ||
        r.slug.toLowerCase().includes(query) ||
        (r.adminEmail?.toLowerCase().includes(query) ?? false)
      );
    });

    list = [...list].sort((a, b) => {
      if (sort === "entregados") {
        return b.entregadosEsteMes - a.entregadosEsteMes;
      }
      if (sort === "actividad") {
        return (
          new Date(b.ultimaActividad).getTime() -
          new Date(a.ultimaActividad).getTime()
        );
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return list;
  }, [rows, q, estado, liquidacion, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  function clearFilters() {
    setQ("");
    setEstado("todas");
    setLiquidacion("todas");
    setSort("recientes");
    setPage(1);
  }

  function onToggle(id: string, activa: boolean) {
    startTransition(async () => {
      try {
        await toggleLogisticaActiva(id, activa);
        toast.success(activa ? "Logística activada" : "Logística desactivada");
        router.refresh();
      } catch {
        toast.error("No se pudo actualizar el estado");
      }
    });
  }

  function goDetail(id: string) {
    router.push(`/superadmin/logisticas/${id}`);
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 sa-surface px-6 py-16 text-center">
        <AlertCircle className="size-8 text-destructive" aria-hidden />
        <div>
          <p className="font-medium">No se pudieron cargar las logísticas</p>
          <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
        </div>
        <Button type="button" onClick={() => router.refresh()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const filtersBlock = (
    <div className="grid gap-3 sm:grid-cols-3">
      <FilterSelect
        id="filtro-estado"
        label="Estado"
        value={estado}
        onChange={(v) => {
          setEstado(v as EstadoFilter);
          setPage(1);
        }}
        options={[
          { value: "todas", label: "Todas" },
          { value: "activas", label: "Activas" },
          { value: "inactivas", label: "Inactivas" },
        ]}
      />
      <FilterSelect
        id="filtro-liquidacion"
        label="Liquidación"
        value={liquidacion}
        onChange={(v) => {
          setLiquidacion(v as LiquidacionFilter);
          setPage(1);
        }}
        options={[
          { value: "todas", label: "Todas" },
          { value: "con_saldo", label: "Con saldo pendiente" },
          { value: "sin_saldo", label: "Sin saldo pendiente" },
        ]}
      />
      <FilterSelect
        id="filtro-orden"
        label="Orden"
        value={sort}
        onChange={(v) => {
          setSort(v as SortKey);
          setPage(1);
        }}
        options={[
          { value: "recientes", label: "Más recientes" },
          { value: "actividad", label: "Mayor actividad" },
          { value: "entregados", label: "Más pedidos entregados" },
        ]}
      />
    </div>
  );

  return (
    <div className={cn("space-y-5", pending && "opacity-90")}>
      <SaPageHeader
        title="Logísticas"
        description="Administrá las empresas, su actividad y sus liquidaciones."
      >
        <Button
          className="sa-touch w-full sm:w-auto"
          render={<Link href="/superadmin/logisticas/nueva" />}
        >
          Nueva logística
        </Button>
      </SaPageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Logísticas activas" value={String(kpis.activas)} />
        <KpiCard
          label="Pedidos entregados este mes"
          value={String(kpis.entregadosEsteMes)}
        />
        <KpiCard
          label="Pedidos sin liquidar"
          value={String(kpis.sinLiquidar)}
        />
        <KpiCard
          label="Facturación pendiente"
          value={formatMoney(kpis.facturacionPendiente)}
        />
      </div>

      <div className="space-y-3 sa-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nombre, slug o email…"
              className={cn(SA_FIELD_CLASS, "w-full pl-9")}
              aria-label="Buscar logísticas"
            />
          </div>

          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-3 text-sm font-medium md:hidden"
              aria-label="Abrir filtros"
            >
              <SlidersHorizontal className="size-3.5" />
              Filtros
              {filtersActive ? (
                <Badge variant="secondary" className="ml-0.5 h-5 px-1.5 text-[10px]">
                  On
                </Badge>
              ) : null}
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl p-4">
              <SheetHeader className="mb-3 text-left">
                <SheetTitle>Filtros</SheetTitle>
              </SheetHeader>
              {filtersBlock}
              <div className="mt-4 flex gap-2">
                {filtersActive ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={clearFilters}
                  >
                    Limpiar
                  </Button>
                ) : null}
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => setFiltersOpen(false)}
                >
                  Aplicar
                </Button>
              </div>
            </SheetContent>
          </Sheet>

          {filtersActive ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1 text-muted-foreground"
              onClick={clearFilters}
            >
              <X className="size-3.5" />
              Limpiar
            </Button>
          ) : null}
        </div>

        <div className="hidden md:block">{filtersBlock}</div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <Building2 className="size-8 text-muted-foreground/50" />
            <p className="font-medium">Todavía no hay logísticas</p>
            <p className="text-sm text-muted-foreground">
              Creá la primera para empezar a operar.
            </p>
            <Button
              className="mt-2"
              render={<Link href="/superadmin/logisticas/nueva" />}
            >
              Nueva logística
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
            <p className="font-medium">Sin resultados</p>
            <p className="text-sm text-muted-foreground">
              Probá otro buscador o limpiá los filtros.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Logística</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Clientes</TableHead>
                    <TableHead className="text-right">Choferes</TableHead>
                    <TableHead className="text-right">$/paquete</TableHead>
                    <TableHead className="text-right">
                      Entregados este mes
                    </TableHead>
                    <TableHead className="text-right">Sin liquidar</TableHead>
                    <TableHead className="text-right">
                      Importe pendiente
                    </TableHead>
                    <TableHead>Última actividad</TableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Acciones</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageRows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
                      onClick={() => goDetail(row.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          goDetail(row.id);
                        }
                      }}
                      tabIndex={0}
                      role="link"
                    >
                      <TableCell>
                        <div className="min-w-0">
                          <p className="font-medium leading-tight">
                            {row.nombre}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.slug}
                          </p>
                          {row.adminEmail ? (
                            <p
                              className="truncate text-[11px] text-muted-foreground/80"
                              title={row.adminEmail}
                            >
                              {row.adminEmail}
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <EstadoBadge activa={row.activa} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.clientes}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.choferes}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-[#05ba75]">
                        {formatMoney(row.precioPorEntrega)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.entregadosEsteMes}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.sinLiquidar}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(row.importePendiente)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatActividad(row.ultimaActividad)}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <RowActions
                          row={row}
                          onToggle={onToggle}
                          onDelete={() =>
                            setDeleteTarget({ id: row.id, nombre: row.nombre })
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-2 md:hidden">
              {pageRows.map((row) => (
                <div
                  key={row.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => goDetail(row.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      goDetail(row.id);
                    }
                  }}
                  className="cursor-pointer sa-row-hover cursor-pointer rounded-xl border border-white/10 bg-black/20 p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium leading-tight">{row.nombre}</p>
                        <EstadoBadge activa={row.activa} />
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {row.slug}
                      </p>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        row={row}
                        onToggle={onToggle}
                        onDelete={() =>
                          setDeleteTarget({ id: row.id, nombre: row.nombre })
                        }
                      />
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        $/paquete
                      </p>
                      <p className="tabular-nums text-[#05ba75]">
                        {formatMoney(row.precioPorEntrega)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Entregados mes
                      </p>
                      <p className="tabular-nums">{row.entregadosEsteMes}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Sin liquidar
                      </p>
                      <p className="tabular-nums">{row.sinLiquidar}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Importe pendiente
                      </p>
                      <p className="font-semibold tabular-nums text-foreground">
                        {formatMoney(row.importePendiente)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Última actividad
                      </p>
                      <p className="text-muted-foreground">
                        {formatActividad(row.ultimaActividad)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-sm">
                <p className="text-muted-foreground">
                  {filtered.length} resultado
                  {filtered.length === 1 ? "" : "s"} · pág. {safePage}/
                  {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(totalPages, p + 1))
                    }
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {deleteTarget ? (
        <DeleteLogisticaDialog
          open={!!deleteTarget}
          onOpenChange={(o) => {
            if (!o) setDeleteTarget(null);
          }}
          logisticaId={deleteTarget.id}
          logisticaNombre={deleteTarget.nombre}
        />
      ) : null}
    </div>
  );
}
