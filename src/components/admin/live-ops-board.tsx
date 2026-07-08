"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Radio, RefreshCw } from "lucide-react";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { PageHeader } from "@/components/admin/page-header";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import type { LiveSnapshot } from "@/lib/live-types";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

function timeAgo(iso: string) {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 10) return "ahora";
  if (sec < 60) return `hace ${sec}s`;
  return `hace ${Math.floor(sec / 60)}m`;
}

export function LiveOpsBoard({ initial }: { initial: LiveSnapshot }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [paused, setPaused] = useState(false);

  const fetchLive = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/live/snapshot", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as LiveSnapshot;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(fetchLive, POLL_MS);
    return () => clearInterval(id);
  }, [fetchLive, paused]);

  const kpis = [
    { key: "EN_CAMINO" as const, label: "En camino", color: "text-amber-600 dark:text-amber-400" },
    { key: "ASIGNADO" as const, label: "Asignados", color: "text-blue-600 dark:text-blue-400" },
    { key: "ENTREGADO" as const, label: "Entregados", color: "text-green-600 dark:text-green-400" },
    { key: "FALLIDO" as const, label: "Fallidos", color: "text-red-600 dark:text-red-400" },
  ];

  const mapPoints = [
    ...data.points.map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      label: p.label,
      estado: p.estado,
      orden: p.orden,
      kind: "destino" as const,
    })),
    ...(data.choferes ?? []).map((c) => ({
      id: `chofer-${c.choferId}`,
      lat: c.lat,
      lng: c.lng,
      label: c.nombre,
      sublabel: "En ruta ahora",
      kind: "chofer" as const,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centro en vivo"
        description="Operación del día — se actualiza solo cada 15 segundos"
      >
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className={cn(
                "size-2 rounded-full",
                paused ? "bg-muted-foreground" : "animate-pulse bg-green-500",
              )}
            />
            {paused ? "Pausado" : "En vivo"}
            · {timeAgo(data.updatedAt)}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            {paused ? "Reanudar" : "Pausar"}
          </button>
          <button
            type="button"
            onClick={fetchLive}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Actualizar
          </button>
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.key} className="surface-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {k.label}
            </p>
            <p className={cn("mt-1 text-3xl font-bold tabular-nums", k.color)}>
              {data.counts[k.key]}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="surface-card overflow-hidden lg:col-span-3">
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <Radio className="size-4 text-primary" />
            <h2 className="font-semibold">Mapa en vivo</h2>
            <span className="text-xs text-muted-foreground">
              {data.points.length} destino(s)
              {(data.choferes ?? []).length > 0 &&
                ` · ${(data.choferes ?? []).length} chofer(es) GPS`}
            </span>
          </div>
          <MapaEnvios points={mapPoints} height="360px" />
        </section>

        <section className="surface-card lg:col-span-2">
          <h2 className="border-b px-4 py-3 font-semibold">Rutas activas</h2>
          <ul className="max-h-[360px] divide-y overflow-y-auto">
            {data.rutasActivas.length === 0 ? (
              <li className="p-4 text-sm text-muted-foreground">
                Sin rutas en curso hoy
              </li>
            ) : (
              data.rutasActivas.map((r) => {
                const gps = (data.choferes ?? []).find((c) => c.rutaId === r.id);
                return (
                <li key={r.id} className="p-4">
                  <Link
                    href={`/admin/rutas/${r.id}`}
                    className="font-medium hover:underline"
                  >
                    {r.chofer}
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.entregados}/{r.total} entregados
                    {r.enCamino > 0 && ` · ${r.enCamino} en camino`}
                    {gps && (
                      <span className="ml-1 text-teal-700">· GPS activo</span>
                    )}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${r.progress}%` }}
                    />
                  </div>
                </li>
                );
              })
            )}
          </ul>
        </section>
      </div>

      <section className="surface-card">
        <h2 className="border-b px-4 py-3 font-semibold">Actividad reciente</h2>
        <ul className="max-h-[320px] divide-y overflow-y-auto">
          {data.eventosRecientes.map((ev) => (
            <li key={ev.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <EstadoBadge estado={ev.estado} />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/admin/envios/${ev.envioId}`}
                  className="font-medium hover:underline"
                >
                  {ev.destinatario}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {ESTADO_ENVIO_LABELS[ev.estado]}
                  {ev.nota ? ` — ${ev.nota}` : ""}
                </p>
              </div>
              <time className="shrink-0 text-xs text-muted-foreground">
                {new Intl.DateTimeFormat("es-AR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                }).format(new Date(ev.createdAt))}
              </time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
