/** Dispara WhatsApp + email en paralelo (fire-and-forget). */

export function notifyEnvioCreadoAsync(envioId: string) {
  void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioCreadoEmailAsync(envioId));
}

export function notifyEnvioEnCaminoAsync(envioId: string) {
  void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioEnCaminoAsync(envioId));
  void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioEnCaminoEmailAsync(envioId));
}

/**
 * Envíos marcados con ubicación simulada (AuditLog) no notifican a nadie,
 * aunque la simulación ya esté apagada (reintentos, admin, etc.).
 */
async function esEntregaSimulada(envioId: string): Promise<boolean> {
  const { fueEntregaSimulada } = await import("@/lib/audit");
  return fueEntregaSimulada(envioId);
}

export function notifyEnvioEntregadoAsync(envioId: string) {
  void (async () => {
    if (await esEntregaSimulada(envioId)) return;
    void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioEntregadoAsync(envioId));
    void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioEntregadoEmailAsync(envioId));
  })().catch((e) => console.error("[notify:entregado]", envioId, e));
}

export function notifyEnvioFallidoAsync(envioId: string, motivo?: string) {
  void (async () => {
    if (await esEntregaSimulada(envioId)) return;
    void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioFallidoAsync(envioId, motivo));
    void import("@/lib/email/notify-envio").then((m) =>
      m.notifyEnvioFallidoEmailAsync(envioId, motivo),
    );
    void import("@/lib/notifications/cliente-marca").then((m) =>
      m.notifyClienteMarcaFallidoAsync(envioId, motivo),
    );
  })().catch((e) => console.error("[notify:fallido]", envioId, e));
}
