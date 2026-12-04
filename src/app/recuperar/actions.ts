"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { logAudit } from "@/lib/audit";
import { consumeRateLimit } from "@/lib/simple-rate-limit";
import {
  consumeResetToken,
  isValidEmailFormat,
  requestPasswordResetByEmail,
  type ResetTokenLookup,
} from "@/lib/password-reset";

const QUINCE_MIN = 15 * 60_000;
const DEMASIADOS = "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.";

async function ipDelPedido() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim() || "unknown";
  return h.get("x-real-ip")?.trim() || "unknown";
}

export type SolicitarRecuperacionResult = { error: string } | { success: true };

/**
 * "¿Olvidaste tu contraseña?". La respuesta es la misma exista o no el email:
 * la búsqueda, el token y el envío corren después de responder (after).
 */
export async function solicitarRecuperacion(input: {
  email: string;
}): Promise<SolicitarRecuperacionResult> {
  const email = (input.email ?? "").trim().toLowerCase();
  if (!email) return { error: "Ingresá tu email" };
  if (email.length > 254 || !isValidEmailFormat(email)) {
    return { error: "Revisá el email: no parece válido" };
  }

  // Límite por IP y por email, aplicado antes de buscar al usuario para no
  // revelar si existe.
  const ip = await ipDelPedido();
  if (
    !consumeRateLimit(`recuperar:ip:${ip}`, { limit: 5, windowMs: QUINCE_MIN }) ||
    !consumeRateLimit(`recuperar:email:${email}`, {
      limit: 3,
      windowMs: QUINCE_MIN,
    })
  ) {
    return { error: DEMASIADOS };
  }

  after(async () => {
    try {
      await requestPasswordResetByEmail(email);
    } catch (e) {
      console.error(
        "[recuperar] error procesando pedido:",
        e instanceof Error ? e.message : e,
      );
    }
  });

  return { success: true };
}

export type RestablecerPasswordResult =
  | { error: string; estado?: ResetTokenLookup["estado"] }
  | { success: true; loginId: string; loginLabel: string };

export async function restablecerPassword(input: {
  token: string;
  password: string;
  confirmacion: string;
}): Promise<RestablecerPasswordResult> {
  const ip = await ipDelPedido();
  if (
    !consumeRateLimit(`recuperar:reset:${ip}`, {
      limit: 10,
      windowMs: QUINCE_MIN,
    })
  ) {
    return { error: DEMASIADOS };
  }

  const result = await consumeResetToken({
    token: (input.token ?? "").trim(),
    password: input.password ?? "",
    confirmacion: input.confirmacion ?? "",
  });
  if ("error" in result) {
    return { error: result.error, estado: result.estado };
  }

  try {
    await logAudit({
      userId: result.userId,
      accion: "RESTABLECER_PASSWORD",
      entidad: "User",
      entidadId: result.userId,
      detalle: result.creadoPorId
        ? `Contraseña cambiada con link generado por admin (${result.creadoPorId})`
        : "Contraseña cambiada con link pedido por email",
    });
  } catch (e) {
    console.error(
      "[recuperar] no se pudo auditar:",
      e instanceof Error ? e.message : e,
    );
  }

  return {
    success: true,
    loginId: result.loginId,
    loginLabel: result.loginLabel,
  };
}
