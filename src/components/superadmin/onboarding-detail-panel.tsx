"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import {
  updateOnboardingAccionEstado,
  updateOnboardingComercialAction,
  reconcileOnboardingAction,
  setProximaAccionOnboarding,
} from "@/app/superadmin/onboarding/actions";
import { SaPageHeader, SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ESTADO_ONBOARDING_LABELS } from "@/lib/onboarding/states";
import { kitBaseUrl, whatsappShareUrl } from "@/lib/onboarding/kit";
import { cn } from "@/lib/utils";

type Evento = {
  id: string;
  tipo: string;
  senal: string;
  detalle: string | null;
  desdeEstado: string | null;
  haciaEstado: string | null;
  createdAt: string;
};

type Accion = {
  id: string;
  regla: string;
  estado: string;
  motivo: string;
  mensajeSugerido: string;
  enlaceRelativo: string | null;
  disparadaAt: string;
  notas: string | null;
};

export type OnboardingDetailData = {
  logisticaId: string;
  estado: string;
  hitoAlcanzado: string;
  porcentajeAvance: number;
  pasoBloqueado: string | null;
  riesgoNivel: string;
  enRiesgoMotivo: string | null;
  precioPorEntrega: number;
  volumenMensualEstimado: number | null;
  canalIngresoEsperado: string | null;
  responsableComercialUserId: string | null;
  proximaAccion: string | null;
  primerLoginAt: string | null;
  configuracionSenal: string | null;
  primeraEntregaAt: string | null;
  clienteActivoAt: string | null;
  recurrenteDentroVentana: boolean | null;
  diasHastaReoperacion: number | null;
  ultimaOperacionAt: string | null;
  paquetesOperados: number;
  paquetesCargados: number;
  diasHastaPrimeraEntrega: number | null;
  logistica: {
    nombre: string;
    slug: string;
    activa: boolean;
    createdAt: string;
    users: { id: string; nombre: string; email: string; lastLoginAt: string | null }[];
  };
  responsableComercial: { id: string; nombre: string; email: string } | null;
  eventos: Evento[];
  acciones: Accion[];
  comerciales: { id: string; nombre: string; email: string }[];
};

function fmt(iso: string | null) {
  if (!iso) return "—";
  try {
    return format(new Date(iso), "dd MMM yyyy HH:mm", { locale: es });
  } catch {
    return "—";
  }
}

export function OnboardingDetailPanel({ data }: { data: OnboardingDetailData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mensaje, setMensaje] = useState(
    data.acciones.find((a) => a.estado === "PENDIENTE")?.mensajeSugerido ?? "",
  );
  const [proxima, setProxima] = useState(data.proximaAccion ?? "");
  const [volumen, setVolumen] = useState(
    data.volumenMensualEstimado?.toString() ?? "",
  );
  const [canal, setCanal] = useState(data.canalIngresoEsperado ?? "");
  const [responsable, setResponsable] = useState(
    data.responsableComercialUserId ?? "",
  );

  const admin = data.logistica.users[0];

  function run(fn: () => Promise<unknown>, okMsg: string) {
    start(async () => {
      try {
        const r = (await fn()) as { error?: string } | undefined;
        if (r && "error" in r && r.error) {
          toast.error(r.error);
          return;
        }
        toast.success(okMsg);
        router.refresh();
      } catch {
        toast.error("No se pudo completar la acción");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/superadmin/onboarding"
          className="text-sm text-white/50 hover:text-white/80"
        >
          ← Onboarding
        </Link>
        <Link
          href={`/superadmin/logisticas/${data.logisticaId}`}
          className="text-sm text-[#05ba75] hover:underline"
        >
          Ver logística
        </Link>
      </div>

      <SaPageHeader
        title={data.logistica.nombre}
        description={`${data.logistica.slug} · operador logístico`}
      >
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            run(
              () => reconcileOnboardingAction(data.logisticaId),
              "Reconciliado",
            )
          }
        >
          Reconciliar
        </Button>
      </SaPageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sa-surface px-4 py-3">
          <p className="text-xs text-white/50">Estado</p>
          <p className="mt-1 font-medium text-white">
            {ESTADO_ONBOARDING_LABELS[data.estado] ?? data.estado}
          </p>
          <p className="text-xs text-white/40">
            Hito: {ESTADO_ONBOARDING_LABELS[data.hitoAlcanzado]} ·{" "}
            {data.porcentajeAvance}%
          </p>
        </div>
        <div className="sa-surface px-4 py-3">
          <p className="text-xs text-white/50">Paso pendiente</p>
          <p className="mt-1 font-medium text-white">
            {data.pasoBloqueado
              ? ESTADO_ONBOARDING_LABELS[data.pasoBloqueado]
              : "—"}
          </p>
          <p className="text-xs text-white/40">
            Riesgo {data.riesgoNivel}
            {data.enRiesgoMotivo ? ` · ${data.enRiesgoMotivo}` : ""}
          </p>
        </div>
        <div className="sa-surface px-4 py-3">
          <p className="text-xs text-white/50">Operación</p>
          <p className="mt-1 font-medium text-white">
            {data.paquetesCargados} cargados · {data.paquetesOperados} entregados
          </p>
          <p className="text-xs text-white/40">
            Última op. {fmt(data.ultimaOperacionAt)}
          </p>
        </div>
        <div className="sa-surface px-4 py-3">
          <p className="text-xs text-white/50">Primera entrega</p>
          <p className="mt-1 font-medium text-white">
            {fmt(data.primeraEntregaAt)}
          </p>
          <p className="text-xs text-white/40">
            {data.diasHastaPrimeraEntrega != null
              ? `${data.diasHastaPrimeraEntrega}d desde el alta`
              : "Pendiente"}
            {data.clienteActivoAt
              ? ` · Activo ${fmt(data.clienteActivoAt)}`
              : ""}
            {data.diasHastaReoperacion != null
              ? ` · Reoperó en ${data.diasHastaReoperacion}d${
                  data.recurrenteDentroVentana === true
                    ? " (≤14d)"
                    : data.recurrenteDentroVentana === false
                      ? " (fuera)"
                      : ""
                }`
              : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="sa-surface space-y-3 p-4">
          <h2 className="text-sm font-semibold text-white">Datos comerciales</h2>
          <p className="text-xs text-white/45">
            Precio TUKIT → logística:{" "}
            <span className="text-white/80">
              ${data.precioPorEntrega.toFixed(2)} / entrega
            </span>{" "}
            (campo existente, no duplicado)
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-white/50">
              Volumen mensual estimado
              <Input
                className={SA_FIELD_CLASS}
                value={volumen}
                onChange={(e) => setVolumen(e.target.value)}
                inputMode="numeric"
              />
            </label>
            <label className="space-y-1 text-xs text-white/50">
              Canal de ingreso esperado
              <select
                className={cn(SA_FIELD_CLASS, "w-full")}
                value={canal}
                onChange={(e) => setCanal(e.target.value)}
              >
                <option value="">Sin definir</option>
                <option value="MANUAL">Manual</option>
                <option value="CSV">CSV</option>
                <option value="TIENDANUBE">Tiendanube</option>
                <option value="MERCADOLIBRE">Mercado Libre</option>
                <option value="OTRO">Otro</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-white/50 sm:col-span-2">
              Responsable comercial TUKIT
              <select
                className={cn(SA_FIELD_CLASS, "w-full")}
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
              >
                <option value="">Sin asignar</option>
                {data.comerciales.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.email})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs text-white/45">
            Responsable operativo: {admin?.nombre ?? "—"} ({admin?.email ?? "—"})
            {admin?.lastLoginAt
              ? ` · último login ${fmt(admin.lastLoginAt)}`
              : " · sin login real"}
          </p>
          {data.configuracionSenal ? (
            <p className="text-xs text-white/45">
              Señal de configuración: {data.configuracionSenal}
            </p>
          ) : null}
          <Button
            disabled={pending}
            onClick={() =>
              run(
                () =>
                  updateOnboardingComercialAction({
                    logisticaId: data.logisticaId,
                    volumenMensualEstimado: volumen
                      ? Number.parseInt(volumen, 10)
                      : null,
                    canalIngresoEsperado:
                      (canal as
                        | "MANUAL"
                        | "CSV"
                        | "TIENDANUBE"
                        | "MERCADOLIBRE"
                        | "OTRO"
                        | "") || null,
                    responsableComercialUserId: responsable || null,
                  }),
                "Datos comerciales guardados",
              )
            }
          >
            Guardar comercial
          </Button>
        </div>

        <div className="sa-surface space-y-3 p-4">
          <h2 className="text-sm font-semibold text-white">Mensaje sugerido</h2>
          <Textarea
            className={cn(SA_FIELD_CLASS, "min-h-28")}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(mensaje);
                toast.success("Mensaje copiado");
              }}
            >
              Copiar mensaje
            </Button>
            <a
              href={whatsappShareUrl(mensaje)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-lg border border-white/15 px-3 text-sm text-white/80 hover:bg-white/5"
            >
              Abrir WhatsApp
            </a>
            <a
              href={kitBaseUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-[#05ba75] hover:underline"
            >
              Kit de guías
            </a>
          </div>
          <label className="block space-y-1 text-xs text-white/50">
            Próxima acción comercial
            <Input
              className={SA_FIELD_CLASS}
              value={proxima}
              onChange={(e) => setProxima(e.target.value)}
              placeholder="Ej. Llamar martes 11hs"
            />
          </label>
          <Button
            disabled={pending}
            variant="secondary"
            onClick={() =>
              run(
                () =>
                  setProximaAccionOnboarding({
                    logisticaId: data.logisticaId,
                    proximaAccion: proxima,
                  }),
                "Próxima acción guardada",
              )
            }
          >
            Guardar próxima acción
          </Button>
        </div>
      </div>

      <div className="sa-surface space-y-3 p-4">
        <h2 className="text-sm font-semibold text-white">
          Automatizaciones / acciones
        </h2>
        {data.acciones.length === 0 ? (
          <p className="text-sm text-white/45">Sin acciones todavía.</p>
        ) : (
          <ul className="space-y-3">
            {data.acciones.map((a) => (
              <li
                key={a.id}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="bg-white/10 text-white/80">
                        {a.regla}
                      </Badge>
                      <Badge
                        className={cn(
                          a.estado === "PENDIENTE" &&
                            "bg-amber-500/20 text-amber-100",
                          a.estado === "RESUELTA" &&
                            "bg-[rgba(5,186,117,0.18)] text-[#05ba75]",
                          a.estado === "DESCARTADA" &&
                            "bg-white/10 text-white/50",
                          a.estado === "CONTACTADA" &&
                            "bg-sky-500/20 text-sky-100",
                        )}
                      >
                        {a.estado}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-white/80">{a.motivo}</p>
                    <p className="mt-1 text-xs text-white/40">
                      {fmt(a.disparadaAt)}
                    </p>
                  </div>
                  {a.estado === "PENDIENTE" || a.estado === "CONTACTADA" ? (
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => {
                          setMensaje(a.mensajeSugerido);
                          run(
                            () =>
                              updateOnboardingAccionEstado({
                                accionId: a.id,
                                estado: "CONTACTADA",
                              }),
                            "Marcada como contactada",
                          );
                        }}
                      >
                        Contactado
                      </Button>
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () =>
                              updateOnboardingAccionEstado({
                                accionId: a.id,
                                estado: "RESUELTA",
                              }),
                            "Acción resuelta",
                          )
                        }
                      >
                        Resolver
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () =>
                              updateOnboardingAccionEstado({
                                accionId: a.id,
                                estado: "DESCARTADA",
                              }),
                            "Acción descartada",
                          )
                        }
                      >
                        Descartar
                      </Button>
                    </div>
                  ) : null}
                </div>
                <p className="mt-2 text-sm whitespace-pre-wrap text-white/60">
                  {a.mensajeSugerido}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="sa-surface space-y-3 p-4">
        <h2 className="text-sm font-semibold text-white">Timeline</h2>
        {data.eventos.length === 0 ? (
          <p className="text-sm text-white/45">Sin eventos.</p>
        ) : (
          <ol className="space-y-3 border-l border-white/10 pl-4">
            {data.eventos.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute top-1.5 -left-[1.28rem] size-2 rounded-full bg-[#05ba75]" />
                <p className="text-sm text-white/85">
                  <span className="font-medium">{e.senal}</span>
                  {e.haciaEstado
                    ? ` → ${ESTADO_ONBOARDING_LABELS[e.haciaEstado] ?? e.haciaEstado}`
                    : ""}
                </p>
                {e.detalle ? (
                  <p className="text-xs text-white/50">{e.detalle}</p>
                ) : null}
                <p className="text-[11px] text-white/35">{fmt(e.createdAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
