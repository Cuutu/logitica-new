import "server-only";

import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { guardarPasswordNueva } from "@/lib/password-change";
import { publicAppUrl } from "@/lib/auth-routes";
import { findUserByLoginIdentifier } from "@/lib/portal-login.server";
import {
  isPortalSyntheticEmail,
  portalLoginLabel,
} from "@/lib/portal-login-utils";
import { sendEmail } from "@/lib/email/send";
import { passwordResetEmail } from "@/lib/email/templates/password-reset";

/** 32 bytes → 43 caracteres base64url. */
const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const RESET_TTL_AUTOSERVICIO_MS = 60 * 60 * 1000;
export const RESET_TTL_ADMIN_MS = 24 * 60 * 60 * 1000;

/** Tope de links pedidos por email por usuario y por hora (persistente en DB). */
const MAX_PEDIDOS_POR_HORA = 3;

export const PASSWORD_MIN_LENGTH = 6;
/** bcrypt ignora lo que pase de 72 bytes. */
const PASSWORD_MAX_BYTES = 72;

const BCRYPT_ROUNDS = 10;

// ---------------------------------------------------------------------------
// Lógica pura (testeable sin DB)
// ---------------------------------------------------------------------------

export function hashResetToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Token aleatorio para el link + el hash que se guarda en DB. */
export function generateResetToken() {
  const token = randomBytes(RESET_TOKEN_BYTES).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

export function isWellFormedResetToken(token: string | null | undefined) {
  return typeof token === "string" && RESET_TOKEN_PATTERN.test(token);
}

export function buildPasswordResetUrl(token: string) {
  return `${publicAppUrl()}/recuperar/${token}`;
}

export function isValidEmailFormat(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Mismas reglas que el resto del proyecto (mín. 6) + tope de bcrypt. */
export function validateNewPassword(
  password: string | null | undefined,
  confirmacion: string | null | undefined,
): string | null {
  if (!password) return "Ingresá la contraseña nueva";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres`;
  }
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    return "La contraseña es demasiado larga (máximo 72 caracteres)";
  }
  if (password !== confirmacion) return "Las contraseñas no coinciden";
  return null;
}

export type ResetTokenEstado =
  | "valido"
  | "usado"
  | "vencido"
  | "usuario_inactivo";

export function resolveResetTokenEstado(
  row: { usedAt: Date | null; expiresAt: Date; userActivo: boolean },
  now: Date = new Date(),
): ResetTokenEstado {
  if (row.usedAt) return "usado";
  if (row.expiresAt.getTime() <= now.getTime()) return "vencido";
  if (!row.userActivo) return "usuario_inactivo";
  return "valido";
}

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

const tokenUserSelect = {
  id: true,
  email: true,
  nombre: true,
  activo: true,
  logistica: { select: { nombre: true } },
  cliente: { select: { logistica: { select: { nombre: true } } } },
} as const;

function logisticaNombreDe(user: {
  logistica: { nombre: string } | null;
  cliente: { logistica: { nombre: string } } | null;
}) {
  return user.logistica?.nombre ?? user.cliente?.logistica.nombre ?? null;
}

/**
 * Crea un token de cambio de contraseña. Devuelve el token en claro (solo
 * para armar el link); en DB queda únicamente el SHA-256.
 */
export async function createPasswordResetToken(input: {
  userId: string;
  ttlMs: number;
  creadoPorId?: string | null;
  /** Anula los links pendientes del usuario (ej. admin regenera el link). */
  anularPendientes?: boolean;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const { token, tokenHash } = generateResetToken();
  const expiresAt = new Date(now.getTime() + input.ttlMs);

  await prisma.$transaction(async (tx) => {
    if (input.anularPendientes) {
      await tx.passwordResetToken.updateMany({
        where: { userId: input.userId, usedAt: null },
        data: { usedAt: now },
      });
    }
    await tx.passwordResetToken.create({
      data: {
        userId: input.userId,
        tokenHash,
        expiresAt,
        creadoPorId: input.creadoPorId ?? null,
      },
    });
  });

  return { token, expiresAt, url: buildPasswordResetUrl(token) };
}

/**
 * Pedido de "¿Olvidaste tu contraseña?". Nunca revela si el email existe:
 * el llamador muestra siempre el mismo mensaje y corre esto fuera de la
 * respuesta (after) para no filtrar por tiempos.
 */
export async function requestPasswordResetByEmail(
  rawEmail: string,
  now: Date = new Date(),
): Promise<"enviado" | "omitido"> {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmailFormat(email) || isPortalSyntheticEmail(email)) {
    return "omitido";
  }

  const user = await findUserByLoginIdentifier(email);
  if (!user || !user.activo || isPortalSyntheticEmail(user.email)) {
    return "omitido";
  }

  const recientes = await prisma.passwordResetToken.count({
    where: {
      userId: user.id,
      creadoPorId: null,
      createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) },
    },
  });
  if (recientes >= MAX_PEDIDOS_POR_HORA) return "omitido";

  const { url } = await createPasswordResetToken({
    userId: user.id,
    ttlMs: RESET_TTL_AUTOSERVICIO_MS,
    now,
  });

  const content = passwordResetEmail({
    nombre: user.nombre,
    resetUrl: url,
    vigencia: "1 hora",
  });
  const result = await sendEmail({ to: user.email, ...content });
  if (!result.sent) {
    // Sin el link ni el email en el log.
    console.error("[recuperar] no se pudo enviar el email:", result.error);
  }
  return "enviado";
}

export type ResetTokenLookup =
  | { estado: "invalido" }
  | {
      estado: Exclude<ResetTokenEstado, "valido">;
      creadoPorAdmin: boolean;
      logisticaNombre: string | null;
    }
  | {
      estado: "valido";
      creadoPorAdmin: boolean;
      logisticaNombre: string | null;
      nombre: string;
      loginLabel: string;
      expiresAt: Date;
    };

export async function lookupResetToken(
  token: string,
  now: Date = new Date(),
): Promise<ResetTokenLookup> {
  if (!isWellFormedResetToken(token)) return { estado: "invalido" };

  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: {
      usedAt: true,
      expiresAt: true,
      creadoPorId: true,
      user: { select: tokenUserSelect },
    },
  });
  if (!row) return { estado: "invalido" };

  const estado = resolveResetTokenEstado(
    { usedAt: row.usedAt, expiresAt: row.expiresAt, userActivo: row.user.activo },
    now,
  );
  const base = {
    creadoPorAdmin: Boolean(row.creadoPorId),
    logisticaNombre: logisticaNombreDe(row.user),
  };
  if (estado !== "valido") return { estado, ...base };

  return {
    estado,
    ...base,
    nombre: row.user.nombre,
    loginLabel: portalLoginLabel(row.user),
    expiresAt: row.expiresAt,
  };
}

export type ConsumeResetResult =
  | { error: string; estado?: ResetTokenLookup["estado"] }
  | {
      success: true;
      userId: string;
      loginId: string;
      loginLabel: string;
      creadoPorId: string | null;
    };

/**
 * Cambia la contraseña con un token válido. Marca el token como usado de
 * forma atómica (no se puede usar dos veces en paralelo) e invalida los
 * otros links pendientes del usuario.
 */
export async function consumeResetToken(input: {
  token: string;
  password: string;
  confirmacion: string;
  now?: Date;
}): Promise<ConsumeResetResult> {
  const now = input.now ?? new Date();
  const passwordError = validateNewPassword(input.password, input.confirmacion);
  if (passwordError) return { error: passwordError };

  if (!isWellFormedResetToken(input.token)) {
    return { error: "El link no es válido", estado: "invalido" };
  }

  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(input.token) },
    select: {
      id: true,
      usedAt: true,
      expiresAt: true,
      userId: true,
      creadoPorId: true,
      user: { select: tokenUserSelect },
    },
  });
  if (!row) return { error: "El link no es válido", estado: "invalido" };

  const estado = resolveResetTokenEstado(
    { usedAt: row.usedAt, expiresAt: row.expiresAt, userActivo: row.user.activo },
    now,
  );
  if (estado !== "valido") {
    return { error: mensajeEstadoReset(estado), estado };
  }

  const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const ok = await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;

    await guardarPasswordNueva(tx, { userId: row.userId, hash, now });

    await tx.passwordResetToken.updateMany({
      where: { userId: row.userId, usedAt: null },
      data: { usedAt: now },
    });
    return true;
  });

  if (!ok) {
    return { error: mensajeEstadoReset("usado"), estado: "usado" };
  }

  return {
    success: true,
    userId: row.userId,
    loginId: row.user.email,
    loginLabel: portalLoginLabel(row.user),
    creadoPorId: row.creadoPorId,
  };
}

export function mensajeEstadoReset(estado: ResetTokenLookup["estado"]) {
  switch (estado) {
    case "usado":
      return "Este link ya se usó o fue reemplazado por uno más nuevo";
    case "vencido":
      return "Este link venció";
    case "usuario_inactivo":
      return "Tu usuario está desactivado. Hablá con tu logística";
    case "invalido":
      return "El link no es válido";
    default:
      return "";
  }
}
