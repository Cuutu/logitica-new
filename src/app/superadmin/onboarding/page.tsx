import { requireSuperAdmin } from "@/lib/tenant";
import {
  getOnboardingKpis,
  getOnboardingList,
  listSuperadminComerciales,
} from "@/lib/onboarding/query";
import { OnboardingPanel } from "@/components/superadmin/onboarding-panel";

export default async function OnboardingPage() {
  await requireSuperAdmin();

  const [kpis, rows, comerciales] = await Promise.all([
    getOnboardingKpis(),
    getOnboardingList(),
    listSuperadminComerciales(),
  ]);

  return (
    <OnboardingPanel
      kpis={{
        cuentasCreadas: kpis.cuentasCreadas,
        accesosActivados: kpis.accesosActivados,
        conPrimerPaquete: kpis.conPrimerPaquete,
        conPrimeraRuta: kpis.conPrimeraRuta,
        conPrimeraEntrega: kpis.conPrimeraEntrega,
        clientesActivos: kpis.clientesActivos,
        activadasDentroVentana: kpis.activadasDentroVentana,
        activadasFueraVentana: kpis.activadasFueraVentana,
        activasEnRiesgoInactividad: kpis.activasEnRiesgoInactividad,
        recuperadasPostAlerta: kpis.recuperadasPostAlerta,
        enRiesgo: kpis.enRiesgo,
        accionesPendientes: kpis.accionesPendientes,
        tiempoMedioDias: kpis.tiempoMedioDias,
        tiempoMedianoDias: kpis.tiempoMedianoDias,
        conversionPrimeraEntrega: kpis.conversionPrimeraEntrega,
        porEstado: kpis.porEstado,
      }}
      rows={rows.map((r) => ({
        logisticaId: r.logisticaId,
        nombre: r.nombre,
        slug: r.slug,
        estado: r.estado,
        hitoAlcanzado: r.hitoAlcanzado,
        porcentajeAvance: r.porcentajeAvance,
        pasoBloqueado: r.pasoBloqueado,
        riesgoNivel: r.riesgoNivel,
        enRiesgoMotivo: r.enRiesgoMotivo,
        adminNombre: r.adminNombre,
        responsableComercialNombre: r.responsableComercialNombre,
        canalIngresoEsperado: r.canalIngresoEsperado,
        createdAt: r.createdAt.toISOString(),
        ultimaOperacionAt: r.ultimaOperacionAt?.toISOString() ?? null,
        primeraEntregaAt: r.primeraEntregaAt?.toISOString() ?? null,
        paquetesOperados: r.paquetesOperados,
        proximaAccion: r.proximaAccion,
        accionesPendientes: r.accionesPendientes,
        prioridad: r.prioridad,
        precioPorEntrega: r.precioPorEntrega,
      }))}
      comerciales={comerciales}
    />
  );
}
