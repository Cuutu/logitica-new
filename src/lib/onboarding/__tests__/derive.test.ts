import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import {
  daysToMs,
  getOnboardingThresholds,
  hoursToMs,
} from "@/lib/onboarding/config";
import {
  computeRecurrenciaMetrics,
  deriveOnboarding,
  proposeRecoveryEvents,
  reglasAAutoResolver,
  type OnboardingSignals,
} from "@/lib/onboarding/derive";
import { proposeAcciones } from "@/lib/onboarding/propose";
import { buildMensaje, enlaceParaRegla as enlaceAbsolutoParaRegla } from "@/lib/onboarding/messages";

const thresholds = {
  ventanaRecurrenciaDias: 14,
  riesgoSinLoginHoras: 48,
  riesgoSinPaqueteHoras: 72,
  riesgoSinRutaHoras: 48,
  riesgoSinReoperarDias: 14,
  riesgoActivoInactivoDias: 30,
};

function baseSignals(
  overrides: Partial<OnboardingSignals> = {},
): OnboardingSignals {
  const createdAt = new Date("2026-08-01T12:00:00.000Z");
  return {
    logisticaId: "L1",
    createdAt,
    primerAdminLoginAt: null,
    primerAdminLoginUserId: null,
    depositoConfigured: false,
    depositoAt: null,
    primeraZonaAt: null,
    primerClienteComercialAt: null,
    primerChoferAt: null,
    primerPaqueteAt: null,
    primerPaqueteId: null,
    paquetesCargados: 0,
    primeraRutaDespachadaAt: null,
    primeraRutaId: null,
    primeraEntregaAt: null,
    primerEnvioEntregadoId: null,
    paquetesOperados: 0,
    primerEnvioPostEntregaAt: null,
    primerEnvioPostEntregaId: null,
    ultimaOperacionAt: null,
    tieneChofer: false,
    ...overrides,
  };
}

function pipelineHastaEntrega(
  overrides: Partial<OnboardingSignals> = {},
): OnboardingSignals {
  return baseSignals({
    primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
    primerAdminLoginUserId: "U1",
    primerChoferAt: new Date("2026-08-02T10:00:00Z"),
    primerPaqueteAt: new Date("2026-08-02T11:00:00Z"),
    primerPaqueteId: "E1",
    paquetesCargados: 1,
    primeraRutaDespachadaAt: new Date("2026-08-02T12:00:00Z"),
    primeraRutaId: "R1",
    primeraEntregaAt: new Date("2026-08-02T15:00:00Z"),
    primerEnvioEntregadoId: "E1",
    paquetesOperados: 1,
    ultimaOperacionAt: new Date("2026-08-02T15:00:00Z"),
    tieneChofer: true,
    ...overrides,
  });
}

describe("onboarding derive — transiciones", () => {
  it("CUENTA_CREADA por defecto", () => {
    const d = deriveOnboarding(
      baseSignals(),
      thresholds,
      new Date("2026-08-01T13:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("CUENTA_CREADA");
    expect(d.estado).toBe("CUENTA_CREADA");
  });

  it("ACCESO_ACTIVADO requiere login real ADMIN", () => {
    const d = deriveOnboarding(
      baseSignals({
        primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
        primerAdminLoginUserId: "U1",
      }),
      thresholds,
      new Date("2026-08-01T15:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("ACCESO_ACTIVADO");
    expect(d.primerLoginAt).not.toBeNull();
  });

  it("CONFIGURACION_INICIADA registra señal concreta", () => {
    const d = deriveOnboarding(
      baseSignals({
        primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
        primerAdminLoginUserId: "U1",
        primerClienteComercialAt: new Date("2026-08-01T16:00:00Z"),
      }),
      thresholds,
      new Date("2026-08-01T17:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("CONFIGURACION_INICIADA");
    expect(d.configuracionSenal).toBe("CLIENTE");
  });

  it("pipeline hasta PRIMERA_ENTREGA_COMPLETADA", () => {
    const d = deriveOnboarding(
      pipelineHastaEntrega(),
      thresholds,
      new Date("2026-08-02T16:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("PRIMERA_ENTREGA_COMPLETADA");
    expect(d.estado).toBe("PRIMERA_ENTREGA_COMPLETADA");
  });
});

describe("CLIENTE_ACTIVO — sin techo de días + métrica ventana", () => {
  it("reoperación dentro de 14 días → activo + recurrenteDentroVentana", () => {
    const d = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: new Date("2026-08-05T10:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: new Date("2026-08-05T10:00:00Z"),
      }),
      thresholds,
      new Date("2026-08-05T11:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(d.clienteActivoAt?.toISOString()).toBe("2026-08-05T10:00:00.000Z");
    expect(d.recurrenteDentroVentana).toBe(true);
    expect(d.diasHastaReoperacion).toBe(3);
  });

  it("reoperación exactamente en el límite (14d) → dentro de ventana", () => {
    const primeraEntregaAt = new Date("2026-08-02T15:00:00Z");
    const limite = new Date(
      primeraEntregaAt.getTime() + daysToMs(14),
    );
    const metrics = computeRecurrenciaMetrics(
      primeraEntregaAt,
      limite,
      14,
    );
    expect(metrics.recurrenteDentroVentana).toBe(true);
    expect(metrics.diasHastaReoperacion).toBe(14);

    const d = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: limite,
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: limite,
      }),
      thresholds,
      new Date(limite.getTime() + 1000),
    );
    expect(d.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(d.recurrenteDentroVentana).toBe(true);
  });

  it("reoperación después de 14 días → sigue CLIENTE_ACTIVO, fuera de ventana", () => {
    const d = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: new Date("2026-08-20T10:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: new Date("2026-08-20T10:00:00Z"),
      }),
      thresholds,
      new Date("2026-08-20T11:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(d.estado).toBe("CLIENTE_ACTIVO");
    expect(d.clienteActivoAt).not.toBeNull();
    expect(d.recurrenteDentroVentana).toBe(false);
    expect(d.diasHastaReoperacion).toBe(18);
    expect(d.riesgo.codigo).toBeNull();
  });

  it("sin reoperación no activa; métricas null", () => {
    const d = deriveOnboarding(
      pipelineHastaEntrega(),
      thresholds,
      new Date("2026-08-03T10:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("PRIMERA_ENTREGA_COMPLETADA");
    expect(d.clienteActivoAt).toBeNull();
    expect(d.recurrenteDentroVentana).toBeNull();
    expect(d.diasHastaReoperacion).toBeNull();
  });
});

describe("recuperación de riesgo", () => {
  it("SIN_REOPERAR se limpia al reoperar (aunque sea día 20)", () => {
    const enRiesgo = deriveOnboarding(
      pipelineHastaEntrega(),
      thresholds,
      new Date("2026-08-20T12:00:00Z"),
    );
    expect(enRiesgo.riesgo.codigo).toBe("SIN_REOPERAR");
    expect(enRiesgo.estado).toBe("CLIENTE_EN_RIESGO");

    const recuperado = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: new Date("2026-08-20T15:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: new Date("2026-08-20T15:00:00Z"),
      }),
      thresholds,
      new Date("2026-08-20T16:00:00Z"),
    );
    expect(recuperado.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(recuperado.estado).toBe("CLIENTE_ACTIVO");
    expect(recuperado.riesgo.codigo).toBeNull();
    expect(reglasAAutoResolver(recuperado)).toContain("SIN_REOPERAR");

    const events = proposeRecoveryEvents({
      derived: recuperado,
      prevEnRiesgoMotivo: enRiesgo.riesgo.motivo,
      prevEstado: enRiesgo.estado,
      prevHito: enRiesgo.hitoAlcanzado,
    });
    expect(events.some((e) => e.senal === "RECUPERACION_SIN_REOPERAR")).toBe(
      true,
    );
    expect(events.some((e) => e.senal === "REOPERACION_FUERA_VENTANA")).toBe(
      true,
    );
    // Idempotencia: mismos refs
    const again = proposeRecoveryEvents({
      derived: recuperado,
      prevEnRiesgoMotivo: enRiesgo.riesgo.motivo,
      prevEstado: enRiesgo.estado,
      prevHito: enRiesgo.hitoAlcanzado,
    });
    expect(again.map((e) => e.dedupeRef)).toEqual(
      events.map((e) => e.dedupeRef),
    );
  });

  it("ACTIVO_INACTIVO se limpia al volver a operar", () => {
    const inactivo = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: new Date("2026-08-05T10:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: new Date("2026-08-05T10:00:00Z"),
      }),
      thresholds,
      new Date("2026-09-10T10:00:00Z"),
    );
    expect(inactivo.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(inactivo.estado).toBe("CLIENTE_EN_RIESGO");
    expect(inactivo.riesgo.codigo).toBe("ACTIVO_INACTIVO");

    const retomadoAt = new Date("2026-09-11T12:00:00Z");
    const recuperado = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 3,
        primerEnvioPostEntregaAt: new Date("2026-08-05T10:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: retomadoAt,
      }),
      thresholds,
      new Date("2026-09-11T13:00:00Z"),
    );
    expect(recuperado.estado).toBe("CLIENTE_ACTIVO");
    expect(recuperado.riesgo.codigo).toBeNull();
    expect(reglasAAutoResolver(recuperado)).toContain("ACTIVO_INACTIVO");

    const events = proposeRecoveryEvents({
      derived: recuperado,
      prevEnRiesgoMotivo: inactivo.riesgo.motivo,
      prevEstado: inactivo.estado,
      prevHito: inactivo.hitoAlcanzado,
    });
    expect(
      events.some((e) => e.senal === "RECUPERACION_ACTIVO_INACTIVO"),
    ).toBe(true);
  });

  it("acciones SIN_REOPERAR dejan de proponerse tras activación", () => {
    const signals = pipelineHastaEntrega({
      paquetesCargados: 2,
      primerEnvioPostEntregaAt: new Date("2026-08-20T15:00:00Z"),
      primerEnvioPostEntregaId: "E2",
      ultimaOperacionAt: new Date("2026-08-20T15:00:00Z"),
    });
    const derived = deriveOnboarding(
      signals,
      thresholds,
      new Date("2026-08-20T16:00:00Z"),
    );
    const proposed = proposeAcciones({
      signals,
      derived,
      thresholds,
      ctx: {
        nombreAdmin: "Franco",
        nombreLogistica: "Demo",
        nombreResponsableTukit: null,
      },
      now: new Date("2026-08-20T16:00:00Z"),
    });
    expect(proposed.some((p) => p.regla === "SIN_REOPERAR")).toBe(false);
  });
});

describe("onboarding derive — riesgo / inactividad", () => {
  it("sin login > 48h → EN_RIESGO", () => {
    const d = deriveOnboarding(
      baseSignals(),
      thresholds,
      new Date("2026-08-04T12:00:00Z"),
    );
    expect(d.estado).toBe("CLIENTE_EN_RIESGO");
    expect(d.riesgo.codigo).toBe("SIN_LOGIN");
  });

  it("login sin paquetes > 72h → EN_RIESGO", () => {
    const d = deriveOnboarding(
      baseSignals({
        primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
        primerAdminLoginUserId: "U1",
      }),
      thresholds,
      new Date("2026-08-05T14:00:00Z"),
    );
    expect(d.riesgo.codigo).toBe("SIN_PAQUETE");
    expect(d.estado).toBe("CLIENTE_EN_RIESGO");
  });

  it("activo sin operación 30d → EN_RIESGO", () => {
    const d = deriveOnboarding(
      pipelineHastaEntrega({
        paquetesCargados: 2,
        primerEnvioPostEntregaAt: new Date("2026-08-05T10:00:00Z"),
        primerEnvioPostEntregaId: "E2",
        ultimaOperacionAt: new Date("2026-08-05T10:00:00Z"),
      }),
      thresholds,
      new Date("2026-09-10T10:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("CLIENTE_ACTIVO");
    expect(d.estado).toBe("CLIENTE_EN_RIESGO");
    expect(d.riesgo.codigo).toBe("ACTIVO_INACTIVO");
  });
});

describe("onboarding acciones — idempotencia", () => {
  it("dedupeKey determinística por regla", () => {
    const signals = baseSignals();
    const derived = deriveOnboarding(
      signals,
      thresholds,
      new Date("2026-08-04T12:00:00Z"),
    );
    const a = proposeAcciones({
      signals,
      derived,
      thresholds,
      ctx: {
        nombreAdmin: "Franco",
        nombreLogistica: "Demo",
        nombreResponsableTukit: "Ana",
      },
      now: new Date("2026-08-04T12:00:00Z"),
    });
    const b = proposeAcciones({
      signals,
      derived,
      thresholds,
      ctx: {
        nombreAdmin: "Franco",
        nombreLogistica: "Demo",
        nombreResponsableTukit: "Ana",
      },
      now: new Date("2026-08-04T12:00:00Z"),
    });
    expect(a.map((x) => x.dedupeKey)).toEqual(b.map((x) => x.dedupeKey));
    expect(a.find((x) => x.regla === "SIN_LOGIN")?.dedupeKey).toBe(
      "sin_login:L1",
    );
  });

  it("csv fingerprint distinto → acción distinta", () => {
    const fp = createHash("sha256").update("day:err").digest("hex").slice(0, 16);
    const signals = baseSignals({
      primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
      primerAdminLoginUserId: "U1",
    });
    const derived = deriveOnboarding(
      signals,
      thresholds,
      new Date("2026-08-02T10:00:00Z"),
    );
    const proposed = proposeAcciones({
      signals,
      derived,
      thresholds,
      ctx: {
        nombreAdmin: "Franco",
        nombreLogistica: "Demo",
        nombreResponsableTukit: null,
      },
      csvErrorFingerprint: fp,
      now: new Date("2026-08-02T10:00:00Z"),
    });
    expect(
      proposed.some((p) => p.dedupeKey === `csv_error:L1:${fp}`),
    ).toBe(true);
  });

  it("aislamiento: dedupe incluye logisticaId", () => {
    const s1 = baseSignals({ logisticaId: "L1" });
    const s2 = baseSignals({ logisticaId: "L2" });
    const now = new Date("2026-08-04T12:00:00Z");
    const d1 = deriveOnboarding(s1, thresholds, now);
    const d2 = deriveOnboarding(s2, thresholds, now);
    const ctx = {
      nombreAdmin: "A",
      nombreLogistica: "X",
      nombreResponsableTukit: null,
    };
    const k1 = proposeAcciones({
      signals: s1,
      derived: d1,
      thresholds,
      ctx,
      now,
    }).find((x) => x.regla === "SIN_LOGIN")!.dedupeKey;
    const k2 = proposeAcciones({
      signals: s2,
      derived: d2,
      thresholds,
      ctx,
      now,
    }).find((x) => x.regla === "SIN_LOGIN")!.dedupeKey;
    expect(k1).not.toBe(k2);
  });
});

describe("onboarding mensajes + config", () => {
  it("mensaje humano con nombre", () => {
    const msg = buildMensaje("SIN_CHOFER_O_RUTA", {
      nombreAdmin: "Franco Pérez",
      nombreLogistica: "Acme Logística",
      pasoPendiente: "Primera ruta despachada",
      cantidadPaquetes: 3,
      nombreResponsableTukit: "Ana",
      enlaceRelativo: enlaceAbsolutoParaRegla("SIN_CHOFER_O_RUTA"),
    });
    expect(msg).toContain("Franco");
    expect(msg).toContain("Acme Logística");
    expect(msg).toContain("/ayuda/");
    expect(msg.toLowerCase()).not.toContain("paso 4");
  });

  it("thresholds default + helpers", () => {
    const t = getOnboardingThresholds();
    expect(t.ventanaRecurrenciaDias).toBe(14);
    expect(hoursToMs(1)).toBe(3_600_000);
    expect(daysToMs(1)).toBe(86_400_000);
  });

  it("casos incompletos: sin precio/responsable no rompe derive", () => {
    const d = deriveOnboarding(
      baseSignals(),
      thresholds,
      new Date("2026-08-01T13:00:00Z"),
    );
    expect(d.porcentajeAvance).toBeGreaterThan(0);
    const proposed = proposeAcciones({
      signals: baseSignals(),
      derived: d,
      thresholds,
      ctx: {
        nombreAdmin: "hola",
        nombreLogistica: "Sin nombre",
        nombreResponsableTukit: null,
      },
      now: new Date("2026-08-01T13:00:00Z"),
    });
    expect(Array.isArray(proposed)).toBe(true);
  });
});

describe("ruta despachada — solo EN_CURSO/FINALIZADA vía señal", () => {
  it("sin primeraRutaDespachadaAt no avanza a PRIMERA_RUTA", () => {
    const d = deriveOnboarding(
      baseSignals({
        primerAdminLoginAt: new Date("2026-08-01T14:00:00Z"),
        primerAdminLoginUserId: "U1",
        primerPaqueteAt: new Date("2026-08-02T11:00:00Z"),
        primerPaqueteId: "E1",
        paquetesCargados: 1,
        primeraRutaDespachadaAt: null,
        tieneChofer: true,
      }),
      thresholds,
      new Date("2026-08-02T12:00:00Z"),
    );
    expect(d.hitoAlcanzado).toBe("PRIMER_PAQUETE_CARGADO");
  });
});
