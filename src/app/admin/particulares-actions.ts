"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { auth } from "@/lib/auth";
import {
  anularOReintegrarCobro,
  registrarCobroEnvio,
  registrarEntregarSinCobrar,
} from "@/lib/particulares/cobro";
import {
  confirmarRendicionChofer,
  crearRendicionChofer,
} from "@/lib/particulares/rendicion";
import { resolveAuthorizedChofer } from "@/lib/chofer-profile";

export async function marcarCobradoEnvioAction(input: {
  envioId: string;
  importe: number | string;
  medioPago: string;
  /** LOGISTICA | CHOFER — default LOGISTICA en admin */
  tenedorFondos?: string;
  observacion?: string;
  comprobanteUrl?: string;
  idempotencyKey?: string;
}) {
  const session = await requireAdminWriteAction();
  const result = await registrarCobroEnvio({
    envioId: input.envioId,
    logisticaId: session.user.logisticaId!,
    actorUserId: session.user.id,
    importe: input.importe,
    medioPago: input.medioPago,
    tenedorFondos: input.tenedorFondos ?? "LOGISTICA",
    observacion: input.observacion,
    comprobanteUrl: input.comprobanteUrl,
    idempotencyKey: input.idempotencyKey,
  });
  if ("error" in result && result.error) return result;
  revalidatePath(`/admin/envios/${input.envioId}`);
  revalidatePath("/admin/envios");
  return result;
}

export async function anularReintegrarCobroAction(input: {
  envioId: string;
  to: "ANULADO" | "REINTEGRADO";
  motivo: string;
}) {
  const session = await requireAdminWriteAction();
  const result = await anularOReintegrarCobro({
    envioId: input.envioId,
    logisticaId: session.user.logisticaId!,
    actorUserId: session.user.id,
    to: input.to,
    motivo: input.motivo,
  });
  if ("error" in result && result.error) return result;
  revalidatePath(`/admin/envios/${input.envioId}`);
  return result;
}

export async function choferRegistrarCobroAction(input: {
  envioId: string;
  importe: number | string;
  medioPago: string;
  tenedorFondos: string;
  observacion?: string;
  idempotencyKey?: string;
}) {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };
  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });
  if ("error" in resolved) return { error: resolved.error };

  const result = await registrarCobroEnvio({
    envioId: input.envioId,
    logisticaId: resolved.logisticaId,
    actorUserId: session.user.id,
    actorChoferId: resolved.choferId,
    importe: input.importe,
    medioPago: input.medioPago,
    tenedorFondos: input.tenedorFondos,
    observacion: input.observacion,
    idempotencyKey: input.idempotencyKey,
  });
  if ("error" in result && result.error) return result;
  revalidatePath("/chofer");
  revalidatePath(`/admin/envios/${input.envioId}`);
  return result;
}

export async function choferEntregarSinCobrarAction(input: {
  envioId: string;
  motivo: string;
}) {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };
  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });
  if ("error" in resolved) return { error: resolved.error };

  const result = await registrarEntregarSinCobrar({
    envioId: input.envioId,
    logisticaId: resolved.logisticaId,
    actorUserId: session.user.id,
    actorChoferId: resolved.choferId,
    motivo: input.motivo,
  });
  if ("error" in result && result.error) return result;
  revalidatePath("/chofer");
  return result;
}

export async function uploadComprobanteCobroAction(formData: FormData) {
  const session = await requireAdminWriteAction();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elegí un archivo" };
  }
  if (file.size > 8 * 1024 * 1024) {
    return { error: "Máximo 8 MB" };
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return { error: "Falta BLOB_READ_WRITE_TOKEN" };
  }
  try {
    const blob = await put(
      `cobros/${session.user.logisticaId}/${Date.now()}-${file.name}`,
      file,
      { access: "public", token: process.env.BLOB_READ_WRITE_TOKEN },
    );
    return { url: blob.url };
  } catch {
    return { error: "Error al subir comprobante" };
  }
}

export async function crearRendicionAction(input: {
  choferId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
  importeRendido: number;
  observaciones?: string;
}) {
  const session = await requireAdminWriteAction();
  const result = await crearRendicionChofer({
    logisticaId: session.user.logisticaId!,
    choferId: input.choferId,
    periodoDesdeKey: input.periodoDesdeKey,
    periodoHastaKey: input.periodoHastaKey,
    actorUserId: session.user.id,
    importeRendido: input.importeRendido,
    observaciones: input.observaciones,
  });
  if ("error" in result && result.error) return result;
  revalidatePath("/admin/liquidaciones");
  revalidatePath("/admin/liquidaciones/choferes");
  return result;
}

/** @deprecated No hay UI de rendiciones. Stub conserva firma. */
export async function confirmarRendicionAction(rendicionId: string) {
  const session = await requireAdminWriteAction();
  const result = await confirmarRendicionChofer({
    rendicionId,
    logisticaId: session.user.logisticaId!,
    actorUserId: session.user.id,
  });
  if ("error" in result && result.error) return result;
  revalidatePath("/admin/liquidaciones/choferes");
  return result;
}
