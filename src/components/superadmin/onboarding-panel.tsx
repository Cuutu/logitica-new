"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Search } from "lucide-react";
import { SaPageHeader, SaKpiCard, SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ESTADO_ONBOARDING_LABELS } from "@/lib/onboarding/states";
import { cn } from "@/lib/utils";

export type OnboardingPanelKpis = {
  cuentasCreadas: number;
  accesosActivados: number;
  conPrimerPaquete: number;
  conPrimeraRuta: number;
  conPrimeraEntrega: number;
  clientesActivos: number;
  activadasDentroVentana: number;
  activadasFueraVentana: number;
  activasEnRiesgoInactividad: number;
  recuperadasPostAlerta: number;
  enRiesgo: number;
  accionesPendientes: number;
  tiempoMedioDias: number | null;
  tiempoMedianoDias: number | null;
  conversionPrimeraEntrega: number;
  porEstado: Record<string, number>;
};

export type OnboardingPanelRow = {
  logisticaId: string;
  nombre: string;
  slug: string;
  estado: string;
  hitoAlcanzado: string;
  porcentajeAvance: number;
  pasoBloqueado: string | null;
  riesgoNivel: string;
  enRiesgoMotivo: string | null;
  adminNombre: string | null;
  responsableComercialNombre: string | null;
  canalIngresoEsperado: string | null;
  createdAt: string;
  ultimaOperacionAt: string | null;
  primeraEntregaAt: string | null;
  paquetesOperados: number;
  proximaAccion: string | null;
  accionesPendientes: number;
  prioridad: number;
  precioPorEntrega: number;
};

function fmtRel(iso: string | null) {
  if (!iso) return "—";
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: es });
  } catch {
    return "—";
  }
}

function riesgoBadge(nivel: string) {
  if (nivel === "ALTO")
    return (
      <Badge className="bg-red-500/20 text-red-300 hover:bg-red-500/20">
        Alto
      </Badge>
    );
  if (nivel === "MEDIO")
    return (
      <Badge className="bg-amber-500/20 text-amber-200 hover:bg-amber-500/20">
        Medio
      </Badge>
    );
  return (
    <Badge className="bg-white/10 text-white/60 hover:bg-white/10">Bajo</Badge>
  );
}

function estadoBadge(estado: string) {
  const label = ESTADO_ONBOARDING_LABELS[estado] ?? estado;
  const risk = estado === "CLIENTE_EN_RIESGO";
  const active = estado === "CLIENTE_ACTIVO";
  return (
    <Badge
      className={cn(
        "hover:bg-inherit",
        risk && "bg-red-500/15 text-red-300",
        active && "bg-[rgba(5,186,117,0.18)] text-[#05ba75]",
        !risk && !active && "bg-white/10 text-white/75",
      )}
    >
      {label}
    </Badge>
  );
}

export function OnboardingPanel({
  kpis,
  rows,
  comerciales,
}: {
  kpis: OnboardingPanelKpis;
  rows: OnboardingPanelRow[];
  comerciales: { id: string; nombre: string }[];
}) {
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("TODOS");
  const [riesgo, setRiesgo] = useState("TODOS");
  const [responsable, setResponsable] = useState("TODOS");
  const [canal, setCanal] = useState("TODOS");

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (estado !== "TODOS" && r.estado !== estado) return false;
      if (riesgo !== "TODOS" && r.riesgoNivel !== riesgo) return false;
      if (
        responsable !== "TODOS" &&
        r.responsableComercialNombre !==
          comerciales.find((c) => c.id === responsable)?.nombre
      ) {
        // filter by id via nombre match from row — better pass id
        return false;
      }
      if (canal !== "TODOS" && r.canalIngresoEsperado !== canal) return false;
      if (!qq) return true;
      return (
        r.nombre.toLowerCase().includes(qq) ||
        r.slug.toLowerCase().includes(qq) ||
        (r.adminNombre?.toLowerCase().includes(qq) ?? false)
      );
    });
  }, [rows, q, estado, riesgo, responsable, canal, comerciales]);

  // Fix responsable filter by storing id on rows — filter client-side with nombre for now
  const filtered2 = useMemo(() => {
    if (responsable === "TODOS") return filtered;
    const name = comerciales.find((c) => c.id === responsable)?.nombre;
    if (!name) return filtered;
    return filtered.filter((r) => r.responsableComercialNombre === name);
  }, [filtered, responsable, comerciales]);

  return (
    <div className="space-y-6">
      <SaPageHeader
        title="Onboarding de operadores"
        description="Activación operativa de logísticas: desde el alta hasta la primera entrega y recurrencia."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SaKpiCard label="Cuentas" value={String(kpis.cuentasCreadas)} />
        <SaKpiCard
          label="Activas"
          value={String(kpis.clientesActivos)}
          hint={`${kpis.activadasDentroVentana} ≤14d · ${kpis.activadasFueraVentana} fuera`}
        />
        <SaKpiCard
          label="En riesgo"
          value={String(kpis.enRiesgo)}
          hint={`${kpis.activasEnRiesgoInactividad} activas inactivas · ${kpis.recuperadasPostAlerta} recuperadas`}
        />
        <SaKpiCard
          label="1ª entrega"
          value={String(kpis.conPrimeraEntrega)}
          hint={
            kpis.tiempoMedioDias != null
              ? `Media ${kpis.tiempoMedioDias.toFixed(1)}d · Conv. ${Math.round(kpis.conversionPrimeraEntrega * 100)}%`
              : `${kpis.accionesPendientes} acciones pend.`
          }
        />
      </div>

      <div className="sa-surface space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/35" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar logística, slug o admin…"
              className={cn(SA_FIELD_CLASS, "pl-9")}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className={cn(SA_FIELD_CLASS, "h-9 w-auto min-w-[10rem] text-sm")}
            >
              <option value="TODOS">Todos los estados</option>
              {Object.entries(ESTADO_ONBOARDING_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={riesgo}
              onChange={(e) => setRiesgo(e.target.value)}
              className={cn(SA_FIELD_CLASS, "h-9 w-auto text-sm")}
            >
              <option value="TODOS">Todo riesgo</option>
              <option value="ALTO">Alto</option>
              <option value="MEDIO">Medio</option>
              <option value="BAJO">Bajo</option>
            </select>
            <select
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              className={cn(SA_FIELD_CLASS, "h-9 w-auto text-sm")}
            >
              <option value="TODOS">Todo responsable</option>
              {comerciales.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <select
              value={canal}
              onChange={(e) => setCanal(e.target.value)}
              className={cn(SA_FIELD_CLASS, "h-9 w-auto text-sm")}
            >
              <option value="TODOS">Todo canal</option>
              <option value="MANUAL">Manual</option>
              <option value="CSV">CSV</option>
              <option value="TIENDANUBE">Tiendanube</option>
              <option value="MERCADOLIBRE">Mercado Libre</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-white/45">Operador</TableHead>
                <TableHead className="text-white/45">Estado</TableHead>
                <TableHead className="text-white/45">Riesgo</TableHead>
                <TableHead className="text-white/45">Bloqueo</TableHead>
                <TableHead className="text-white/45">Última op.</TableHead>
                <TableHead className="text-white/45">Resp.</TableHead>
                <TableHead className="text-right text-white/45">Pend.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered2.length === 0 ? (
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableCell colSpan={7} className="py-10 text-center text-white/45">
                    No hay operadores con estos filtros.
                  </TableCell>
                </TableRow>
              ) : (
                filtered2.map((r) => (
                  <TableRow
                    key={r.logisticaId}
                    className="border-white/10 hover:bg-white/[0.03]"
                  >
                    <TableCell>
                      <Link
                        href={`/superadmin/onboarding/${r.logisticaId}`}
                        className="font-medium text-white hover:text-[#05ba75]"
                      >
                        {r.nombre}
                      </Link>
                      <p className="text-xs text-white/40">{r.slug}</p>
                    </TableCell>
                    <TableCell>{estadoBadge(r.estado)}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {riesgoBadge(r.riesgoNivel)}
                        {r.enRiesgoMotivo ? (
                          <p className="max-w-[12rem] truncate text-[11px] text-white/40">
                            {r.enRiesgoMotivo}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-white/70">
                      {r.pasoBloqueado
                        ? ESTADO_ONBOARDING_LABELS[r.pasoBloqueado] ??
                          r.pasoBloqueado
                        : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-white/60">
                      {fmtRel(r.ultimaOperacionAt)}
                    </TableCell>
                    <TableCell className="text-sm text-white/60">
                      {r.responsableComercialNombre ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-white/80">
                      {r.accionesPendientes}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
