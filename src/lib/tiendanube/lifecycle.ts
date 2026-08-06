import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";

/** Desinstalación: no importa más; token invalidado lógicamente. */
export async function deactivateTiendanubeIntegracion(
  integracionId: string,
  reason: "uninstalled" | "manual" | "lgpd",
) {
  const revokeCreds = reason === "uninstalled" || reason === "lgpd";
  await prisma.integracion.update({
    where: { id: integracionId },
    data: {
      activa: false,
      uninstalledAt: revokeCreds ? new Date() : undefined,
      accessToken: revokeCreds ? encryptSecret("revoked") : undefined,
    },
  });
  await logIntegracion({
    integracionId,
    mensaje: `Integración desactivada (${reason})`,
  });
}

export async function suspendTiendanubeIntegracion(integracionId: string) {
  await prisma.integracion.update({
    where: { id: integracionId },
    data: {
      activa: false,
      suspendedAt: new Date(),
    },
  });
  await logIntegracion({
    integracionId,
    mensaje: "App suspendida en Tiendanube",
  });
}

export async function resumeTiendanubeIntegracion(integracionId: string) {
  const row = await prisma.integracion.findUnique({
    where: { id: integracionId },
  });
  if (!row || row.uninstalledAt) {
    await logIntegracion({
      integracionId,
      nivel: "ERROR",
      mensaje: "Resume ignorado — integración desinstalada",
    });
    return;
  }
  try {
    const { decryptSecret } = await import("@/lib/integraciones/crypto");
    if (decryptSecret(row.accessToken) === "revoked") {
      await logIntegracion({
        integracionId,
        nivel: "ERROR",
        mensaje: "Resume ignorado — credenciales revocadas; reconectar OAuth",
      });
      return;
    }
  } catch {
    await logIntegracion({
      integracionId,
      nivel: "ERROR",
      mensaje: "Resume ignorado — token ilegible; reconectar OAuth",
    });
    return;
  }
  await prisma.integracion.update({
    where: { id: integracionId },
    data: {
      activa: true,
      suspendedAt: null,
    },
  });
  await logIntegracion({
    integracionId,
    mensaje: "App reanudada en Tiendanube",
  });
}
