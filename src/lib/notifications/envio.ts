/** Dispara WhatsApp + email en paralelo (fire-and-forget). */

export function notifyEnvioCreadoAsync(envioId: string) {
  void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioCreadoEmailAsync(envioId));
  void import("@/lib/notifications/cliente-marca").then((m) =>
    m.notifyClienteMarcaAsync(envioId, "creado"),
  );
}

export function notifyEnvioEnCaminoAsync(envioId: string) {
  void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioEnCaminoAsync(envioId));
  void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioEnCaminoEmailAsync(envioId));
  void import("@/lib/notifications/cliente-marca").then((m) =>
    m.notifyClienteMarcaAsync(envioId, "en_camino"),
  );
}

export function notifyEnvioEntregadoAsync(envioId: string) {
  void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioEntregadoAsync(envioId));
  void import("@/lib/email/notify-envio").then((m) => m.notifyEnvioEntregadoEmailAsync(envioId));
  void import("@/lib/notifications/cliente-marca").then((m) =>
    m.notifyClienteMarcaAsync(envioId, "entregado"),
  );
}

export function notifyEnvioFallidoAsync(envioId: string, motivo?: string) {
  void import("@/lib/whatsapp/notify").then((m) => m.notifyEnvioFallidoAsync(envioId, motivo));
  void import("@/lib/email/notify-envio").then((m) =>
    m.notifyEnvioFallidoEmailAsync(envioId, motivo),
  );
  void import("@/lib/notifications/cliente-marca").then((m) =>
    m.notifyClienteMarcaAsync(envioId, "fallido", motivo),
  );
}
