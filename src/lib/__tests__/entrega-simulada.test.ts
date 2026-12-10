import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Entregas marcadas con ubicación simulada (AuditLog ENTREGA_UBICACION_SIMULADA)
 * no disparan efectos externos aunque la simulación ya esté apagada.
 */

const mocks = vi.hoisted(() => ({
  auditFindFirst: vi.fn(),
  envioFindUnique: vi.fn(),
  waEntregado: vi.fn(),
  waFallido: vi.fn(),
  emailEntregado: vi.fn(),
  emailFallido: vi.fn(),
  clienteMarcaFallido: vi.fn(),
  markTnDelivered: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    auditLog: { findFirst: mocks.auditFindFirst },
    envio: { findUnique: mocks.envioFindUnique },
  },
}));
vi.mock("next/server", () => ({ after: (fn: () => void) => fn() }));
vi.mock("@/lib/whatsapp/notify", () => ({
  notifyEnvioEntregadoAsync: mocks.waEntregado,
  notifyEnvioFallidoAsync: mocks.waFallido,
}));
vi.mock("@/lib/email/notify-envio", () => ({
  notifyEnvioEntregadoEmailAsync: mocks.emailEntregado,
  notifyEnvioFallidoEmailAsync: mocks.emailFallido,
}));
vi.mock("@/lib/notifications/cliente-marca", () => ({
  notifyClienteMarcaFallidoAsync: mocks.clienteMarcaFallido,
}));
vi.mock("@/lib/tiendanube/client", () => ({
  markTiendanubeOrderDelivered: mocks.markTnDelivered,
  isTiendanubeTemporaryError: () => false,
}));
vi.mock("@/lib/integraciones/crypto", () => ({ decryptSecret: vi.fn() }));
vi.mock("@/lib/integraciones/log", () => ({ logIntegracion: vi.fn() }));
vi.mock("@/lib/tiendanube/config", () => ({ appBaseUrl: () => "http://test" }));

import { AUDIT_ENTREGA_UBICACION_SIMULADA, fueEntregaSimulada } from "@/lib/audit";
import { isLocationSimulationEnabled } from "@/lib/location";
import {
  notifyEnvioEntregadoAsync,
  notifyEnvioFallidoAsync,
} from "@/lib/notifications/envio";
import {
  syncTiendanubeEntrega,
  syncTiendanubeEntregaAsync,
} from "@/lib/tiendanube/sync-outbound";

/** Deja correr los imports dinámicos / promesas fire-and-forget. */
const flush = () => new Promise((r) => setTimeout(r, 20));

function conAuditSimulada(simulada: boolean) {
  mocks.auditFindFirst.mockResolvedValue(simulada ? { id: "audit-1" } : null);
}

describe("fueEntregaSimulada", () => {
  beforeEach(() => vi.clearAllMocks());

  it("true cuando el envío tiene AuditLog de simulación", async () => {
    conAuditSimulada(true);
    await expect(fueEntregaSimulada("env-1")).resolves.toBe(true);
    expect(mocks.auditFindFirst).toHaveBeenCalledWith({
      where: {
        accion: AUDIT_ENTREGA_UBICACION_SIMULADA,
        entidad: "Envio",
        entidadId: "env-1",
      },
      select: { id: true },
    });
  });

  it("false cuando no lo tiene", async () => {
    conAuditSimulada(false);
    await expect(fueEntregaSimulada("env-2")).resolves.toBe(false);
  });
});

describe("efectos externos con simulación apagada", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "");
    vi.stubEnv("NEXT_PUBLIC_ALLOW_PROD_SIMULATION", "");
    vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL", "");
  });

  afterEach(() => vi.unstubAllEnvs());

  it("la simulación está efectivamente apagada", () => {
    expect(isLocationSimulationEnabled()).toBe(false);
  });

  it("envío simulado: no sincroniza con Tiendanube (ni el reintento ni con force)", async () => {
    conAuditSimulada(true);

    const r = await syncTiendanubeEntrega("env-sim", { force: true });
    syncTiendanubeEntregaAsync("env-sim");
    await flush();

    expect(r).toMatchObject({ ok: false, skipped: true });
    expect(mocks.envioFindUnique).not.toHaveBeenCalled();
    expect(mocks.markTnDelivered).not.toHaveBeenCalled();
  });

  it("envío simulado: no notifica entregado ni fallido", async () => {
    conAuditSimulada(true);

    notifyEnvioEntregadoAsync("env-sim");
    notifyEnvioFallidoAsync("env-sim", "Ausente");
    await flush();

    expect(mocks.waEntregado).not.toHaveBeenCalled();
    expect(mocks.emailEntregado).not.toHaveBeenCalled();
    expect(mocks.waFallido).not.toHaveBeenCalled();
    expect(mocks.emailFallido).not.toHaveBeenCalled();
    expect(mocks.clienteMarcaFallido).not.toHaveBeenCalled();
  });

  it("envío real: notifica y consulta Tiendanube como siempre", async () => {
    conAuditSimulada(false);
    mocks.envioFindUnique.mockResolvedValue(null); // no es de TN → skip normal

    notifyEnvioEntregadoAsync("env-real");
    const r = await syncTiendanubeEntrega("env-real");
    await flush();

    expect(mocks.waEntregado).toHaveBeenCalledWith("env-real");
    expect(mocks.emailEntregado).toHaveBeenCalledWith("env-real");
    expect(mocks.envioFindUnique).toHaveBeenCalledOnce();
    expect(r).toMatchObject({ skipped: true, reason: "No aplica sync TN" });
  });
});
