"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  SaEmpty,
  SaPageHeader,
  SA_FIELD_CLASS,
} from "@/components/superadmin/sa-ui";
import { cn } from "@/lib/utils";
import type { AuditoriaLogRow } from "@/lib/superadmin/auditoria-query";

type LogisticaOption = { id: string; nombre: string; slug: string };

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function buildHref(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v && v !== "todas") sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `/superadmin/auditoria?${qs}` : "/superadmin/auditoria";
}

export function AuditoriaPanel({
  rows,
  total,
  page,
  pageSize,
  totalPages,
  logisticas,
  acciones,
  filters,
  loadError,
}: {
  rows: AuditoriaLogRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  logisticas: LogisticaOption[];
  acciones: string[];
  filters: {
    q?: string;
    logisticaId?: string;
    accion?: string;
    desde?: string;
    hasta?: string;
  };
  loadError?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q ?? "");

  function navigate(next: Partial<typeof filters> & { page?: number }) {
    const merged = {
      q: next.q !== undefined ? next.q : filters.q,
      logisticaId:
        next.logisticaId !== undefined ? next.logisticaId : filters.logisticaId,
      accion: next.accion !== undefined ? next.accion : filters.accion,
      desde: next.desde !== undefined ? next.desde : filters.desde,
      hasta: next.hasta !== undefined ? next.hasta : filters.hasta,
      page: next.page != null && next.page > 1 ? String(next.page) : undefined,
    };
    startTransition(() => {
      router.push(buildHref(merged));
    });
  }

  return (
    <div className="space-y-4">
      <SaPageHeader
        title="Auditoría"
        description="Cambios por logística: pricing, cordones, tarifas, liquidaciones y más."
      />

      {loadError ? (
        <div className="sa-surface border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {loadError}
        </div>
      ) : null}

      <form
        className="sa-surface flex flex-col gap-3 p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ q: q.trim() || undefined, page: 1 });
        }}
      >
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end">
          <label className="min-w-0 flex-1 space-y-1">
            <span className="text-xs text-white/45">Buscar</span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-white/35" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Acción, detalle, usuario, logística…"
                className={cn(
                  SA_FIELD_CLASS,
                  "h-9 border-0 bg-transparent pl-9 text-white placeholder:text-white/35",
                )}
              />
            </div>
          </label>

          <label className="space-y-1 sm:w-52">
            <span className="text-xs text-white/45">Logística</span>
            <select
              className={cn(SA_FIELD_CLASS, "w-full")}
              value={filters.logisticaId ?? "todas"}
              onChange={(e) =>
                navigate({
                  logisticaId: e.target.value,
                  page: 1,
                })
              }
            >
              <option value="todas">Todas</option>
              {logisticas.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:w-48">
            <span className="text-xs text-white/45">Acción</span>
            <select
              className={cn(SA_FIELD_CLASS, "w-full")}
              value={filters.accion ?? "todas"}
              onChange={(e) =>
                navigate({
                  accion: e.target.value,
                  page: 1,
                })
              }
            >
              <option value="todas">Todas</option>
              {acciones.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:w-36">
            <span className="text-xs text-white/45">Desde</span>
            <input
              type="date"
              className={cn(SA_FIELD_CLASS, "w-full")}
              value={filters.desde ?? ""}
              onChange={(e) =>
                navigate({
                  desde: e.target.value || undefined,
                  page: 1,
                })
              }
            />
          </label>

          <label className="space-y-1 sm:w-36">
            <span className="text-xs text-white/45">Hasta</span>
            <input
              type="date"
              className={cn(SA_FIELD_CLASS, "w-full")}
              value={filters.hasta ?? ""}
              onChange={(e) =>
                navigate({
                  hasta: e.target.value || undefined,
                  page: 1,
                })
              }
            />
          </label>

          <Button
            type="submit"
            disabled={pending}
            className="h-9 bg-[#05ba75] text-[#050505] hover:bg-[#05ba75]/90"
          >
            Filtrar
          </Button>
        </div>

        <p className="text-xs text-white/40">
          {total.toLocaleString("es-AR")} registro{total === 1 ? "" : "s"}
          {pending ? " · actualizando…" : null}
        </p>
      </form>

      <div className="sa-surface overflow-hidden">
        {rows.length === 0 ? (
          <SaEmpty
            title="Sin registros"
            description="Probá otro filtro o esperá a que haya cambios en alguna logística."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-white/45">Cuándo</TableHead>
                <TableHead className="text-white/45">Logística</TableHead>
                <TableHead className="text-white/45">Quién</TableHead>
                <TableHead className="text-white/45">Acción</TableHead>
                <TableHead className="text-white/45">Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((log) => (
                <TableRow
                  key={log.id}
                  className="border-white/8 hover:bg-white/[0.03]"
                >
                  <TableCell className="whitespace-nowrap text-sm text-white/70">
                    {formatWhen(log.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {log.logisticaId && log.logisticaNombre ? (
                      <Link
                        href={`/superadmin/logisticas/${log.logisticaId}`}
                        className="text-[#05ba75] hover:underline"
                      >
                        {log.logisticaNombre}
                      </Link>
                    ) : (
                      <span className="text-white/35">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div className="text-white">{log.userNombre}</div>
                    <div className="text-[11px] text-white/40">
                      {log.userRol} · {log.userEmail}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-white">{log.accion}</div>
                    <div className="font-mono text-[11px] text-white/35">
                      {log.entidad}
                      {log.entidadId
                        ? ` · ${log.entidadId.slice(0, 8)}`
                        : null}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm text-white/65 sm:max-w-md">
                    {log.detalle ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-white/40">
            Página {page} / {totalPages} · {pageSize} por página
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || pending}
              className="border-white/15 bg-transparent text-white hover:bg-white/5"
              onClick={() => navigate({ page: page - 1 })}
            >
              <ChevronLeft className="size-4" />
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || pending}
              className="border-white/15 bg-transparent text-white hover:bg-white/5"
              onClick={() => navigate({ page: page + 1 })}
            >
              Siguiente
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
