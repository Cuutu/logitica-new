"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import {
  Building2,
  CheckCircle2,
  MoreHorizontal,
  Package,
  Trash2,
  Wallet,
} from "lucide-react";
import { SaKpiCard, SaPageHeader, SaEmpty, SA_MENU_CLASS } from "@/components/superadmin/sa-ui";
import { DeleteLogisticaDialog } from "@/components/superadmin/delete-logistica-dialog";
import { Button } from "@/components/ui/button";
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
import { formatMoney } from "@/lib/liquidaciones/format";
import { cn } from "@/lib/utils";
import type {
  DashboardKpis,
  DashboardLogisticaRow,
} from "@/lib/superadmin/dashboard-query";

function EstadoBadge({ activa }: { activa: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        activa
          ? "bg-[rgba(5,186,117,0.12)] text-[#05ba75] ring-[#05ba75]/25"
          : "bg-white/5 text-white/45 ring-white/10",
      )}
    >
      {activa ? "Activa" : "Inactiva"}
    </span>
  );
}

export function SuperadminDashboard({
  kpis,
  rows,
}: {
  kpis: DashboardKpis;
  rows: DashboardLogisticaRow[];
}) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    nombre: string;
  } | null>(null);

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Dashboard global"
        description="Actividad, entregas y liquidaciones de toda la plataforma."
      >
        <Button
          className="sa-touch w-full sm:w-auto"
          render={<Link href="/superadmin/logisticas/nueva" />}
        >
          Nueva logística
        </Button>
      </SaPageHeader>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SaKpiCard
          label="Logísticas activas"
          value={String(kpis.activas)}
          icon={Building2}
        />
        <SaKpiCard
          label="Entregados hoy"
          value={String(kpis.entregadosHoy)}
          icon={CheckCircle2}
          hint="Primer evento ENTREGADO (AR)"
        />
        <SaKpiCard
          label="Pedidos sin liquidar"
          value={String(kpis.sinLiquidar)}
          icon={Package}
        />
        <SaKpiCard
          label="Importe pendiente"
          value={formatMoney(kpis.importePendiente)}
          icon={Wallet}
          hint="Σ sin liquidar × precio de cada logística"
        />
      </div>

      <div className="sa-surface overflow-hidden">
        <div className="border-b border-white/10 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">
            Logísticas — actividad hoy
          </h2>
        </div>

        {rows.length === 0 ? (
          <SaEmpty
            title="Todavía no hay logísticas"
            description="Creá la primera para empezar a operar."
          >
            <Button
              className="sa-touch mt-2"
              render={<Link href="/superadmin/logisticas/nueva" />}
            >
              Nueva logística
            </Button>
          </SaEmpty>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead>Logística</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Envíos hoy</TableHead>
                    <TableHead className="text-right">Entregados hoy</TableHead>
                    <TableHead className="text-right">Sin liquidar</TableHead>
                    <TableHead className="text-right">Importe</TableHead>
                    <TableHead>Última actividad</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="sa-row-hover cursor-pointer border-white/10"
                      tabIndex={0}
                      role="link"
                      onClick={() =>
                        router.push(`/superadmin/logisticas/${row.id}`)
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/superadmin/logisticas/${row.id}`);
                        }
                      }}
                    >
                      <TableCell>
                        <p className="font-medium text-white">{row.nombre}</p>
                        <p className="text-xs text-white/45">{row.slug}</p>
                      </TableCell>
                      <TableCell>
                        <EstadoBadge activa={row.activa} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.enviosHoy}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-[#05ba75]">
                        {row.entregadosHoy}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.sinLiquidar}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(row.importePendiente)}
                      </TableCell>
                      <TableCell className="text-white/45">
                        {formatDistanceToNow(new Date(row.ultimaActividadIso), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <RowMenu
                          row={row}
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

            <div className="space-y-2 p-3 md:hidden">
              {rows.map((row) => (
                <div
                  key={row.id}
                  role="link"
                  tabIndex={0}
                  className="sa-row-hover cursor-pointer rounded-xl border border-white/10 bg-black/20 p-3 outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]"
                  onClick={() =>
                    router.push(`/superadmin/logisticas/${row.id}`)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/superadmin/logisticas/${row.id}`);
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-white">{row.nombre}</p>
                        <EstadoBadge activa={row.activa} />
                      </div>
                      <p className="text-xs text-white/45">{row.slug}</p>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <RowMenu
                        row={row}
                        onDelete={() =>
                          setDeleteTarget({ id: row.id, nombre: row.nombre })
                        }
                      />
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-[11px] text-white/40">Entregados hoy</p>
                      <p className="tabular-nums text-[#05ba75]">
                        {row.entregadosHoy}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-white/40">Sin liquidar</p>
                      <p className="tabular-nums">{row.sinLiquidar}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-white/40">Importe</p>
                      <p className="font-semibold tabular-nums">
                        {formatMoney(row.importePendiente)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-white/40">Actividad</p>
                      <p className="text-white/50">
                        {formatDistanceToNow(new Date(row.ultimaActividadIso), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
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

function RowMenu({
  row,
  onDelete,
}: {
  row: DashboardLogisticaRow;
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
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={SA_MENU_CLASS}>
        <DropdownMenuItem
          onClick={() => {
            window.location.href = `/superadmin/logisticas/${row.id}`;
          }}
        >
          Ver detalle
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            window.location.href = `/superadmin/liquidaciones/nueva?logisticaId=${row.id}`;
          }}
        >
          Generar liquidación
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash2 className="size-4" />
          Eliminar logística
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
