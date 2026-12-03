import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/tenant";
import { getOnboardingDetail } from "@/lib/onboarding/query";
import { reconcileLogisticaOnboarding } from "@/lib/onboarding/reconcile";
import { OnboardingDetailPanel } from "@/components/superadmin/onboarding-detail-panel";

export default async function OnboardingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;

  try {
    await reconcileLogisticaOnboarding(id);
  } catch (err) {
    console.error("[onboarding.detail.reconcile]", err);
  }

  const detail = await getOnboardingDetail(id);
  if (!detail) notFound();

  return (
    <OnboardingDetailPanel
      data={{
        logisticaId: detail.logisticaId,
        estado: detail.estado,
        hitoAlcanzado: detail.hitoAlcanzado,
        porcentajeAvance: detail.porcentajeAvance,
        pasoBloqueado: detail.pasoBloqueado,
        riesgoNivel: detail.riesgoNivel,
        enRiesgoMotivo: detail.enRiesgoMotivo,
        precioPorEntrega: detail.precioPorEntrega,
        volumenMensualEstimado: detail.volumenMensualEstimado,
        canalIngresoEsperado: detail.canalIngresoEsperado,
        responsableComercialUserId: detail.responsableComercialUserId,
        proximaAccion: detail.proximaAccion,
        primerLoginAt: detail.primerLoginAt?.toISOString() ?? null,
        configuracionSenal: detail.configuracionSenal,
        primeraEntregaAt: detail.primeraEntregaAt?.toISOString() ?? null,
        clienteActivoAt: detail.clienteActivoAt?.toISOString() ?? null,
        recurrenteDentroVentana: detail.recurrenteDentroVentana,
        diasHastaReoperacion: detail.diasHastaReoperacion,
        ultimaOperacionAt: detail.ultimaOperacionAt?.toISOString() ?? null,
        paquetesOperados: detail.paquetesOperados,
        paquetesCargados: detail.paquetesCargados,
        diasHastaPrimeraEntrega: detail.diasHastaPrimeraEntrega,
        logistica: {
          nombre: detail.logistica.nombre,
          slug: detail.logistica.slug,
          activa: detail.logistica.activa,
          createdAt: detail.logistica.createdAt.toISOString(),
          users: detail.logistica.users.map((u) => ({
            id: u.id,
            nombre: u.nombre,
            email: u.email,
            lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
          })),
        },
        responsableComercial: detail.responsableComercial,
        eventos: detail.eventos.map((e) => ({
          id: e.id,
          tipo: e.tipo,
          senal: e.senal,
          detalle: e.detalle,
          desdeEstado: e.desdeEstado,
          haciaEstado: e.haciaEstado,
          createdAt: e.createdAt.toISOString(),
        })),
        acciones: detail.acciones.map((a) => ({
          id: a.id,
          regla: a.regla,
          estado: a.estado,
          motivo: a.motivo,
          mensajeSugerido: a.mensajeSugerido,
          enlaceRelativo: a.enlaceRelativo,
          disparadaAt: a.disparadaAt.toISOString(),
          notas: a.notas,
        })),
        comerciales: detail.comerciales,
      }}
    />
  );
}
