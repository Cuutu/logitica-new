import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { MobileDriverError } from "@/lib/mobile-driver/errors";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
export const DEFAULT_EVIDENCE_RETENTION_DAYS = 180;

export interface EvidenceEncryptionContext {
  logisticaId: string;
  evidenceId: string;
  eventId: string;
}

export interface EncryptedDni {
  dniCiphertext: Buffer;
  dniIv: Buffer;
  dniAuthTag: Buffer;
  dniLast4: string;
  encryptionKeyVersion: string;
}

export function normalizeAndValidateDni(value: string) {
  const normalized = value.trim();
  if (!/^\d{7,8}$/.test(normalized)) {
    throw new MobileDriverError("INVALID_INPUT", {
      message: "DNI inválido",
    });
  }
  return normalized;
}

export function normalizeRecipientFullName(value: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized || normalized.length > 200) {
    throw new MobileDriverError("INVALID_INPUT", {
      message: "Nombre del receptor inválido",
    });
  }
  return normalized;
}

function associatedData(context: EvidenceEncryptionContext) {
  return Buffer.from(
    `${context.logisticaId}:${context.evidenceId}:${context.eventId}`,
    "utf8",
  );
}

function activeKey() {
  const version = process.env.DELIVERY_EVIDENCE_ACTIVE_KEY_VERSION?.trim();
  if (!version || !/^[A-Za-z0-9_-]{1,40}$/.test(version)) {
    throw new Error("Delivery evidence encryption is not configured");
  }
  return { version, key: keyForVersion(version) };
}

function keyForVersion(version: string) {
  const variableName = `DELIVERY_EVIDENCE_KEY_${version}`;
  const encoded = process.env[variableName]?.trim();
  if (!encoded) throw new Error("Delivery evidence encryption is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new Error("Delivery evidence encryption is not configured");
  }
  return key;
}

export function encryptDni(
  dniInput: string,
  context: EvidenceEncryptionContext,
): EncryptedDni {
  const dni = normalizeAndValidateDni(dniInput);
  const { version, key } = activeKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(associatedData(context));
  const ciphertext = Buffer.concat([
    cipher.update(dni, "utf8"),
    cipher.final(),
  ]);

  return {
    dniCiphertext: ciphertext,
    dniIv: iv,
    dniAuthTag: cipher.getAuthTag(),
    dniLast4: dni.slice(-4),
    encryptionKeyVersion: version,
  };
}

export function decryptDni(
  encrypted: EncryptedDni,
  context: EvidenceEncryptionContext,
) {
  const key = keyForVersion(encrypted.encryptionKeyVersion);
  const decipher = createDecipheriv(ALGORITHM, key, encrypted.dniIv);
  decipher.setAAD(associatedData(context));
  decipher.setAuthTag(encrypted.dniAuthTag);
  return Buffer.concat([
    decipher.update(encrypted.dniCiphertext),
    decipher.final(),
  ]).toString("utf8");
}

export function prepareDeliveryEvidence(input: {
  evidenceId: string;
  logisticaId: string;
  routeStopId: string;
  eventId: string;
  recipientFullName: string;
  dni: string;
  comment?: string | null;
  capturedAt: Date;
  capturedLat: number;
  capturedLng: number;
  capturedAccuracy?: number | null;
  createdByUserId: string;
  createdByDeviceId: string;
  retentionDays?: number;
}) {
  const retentionDays = input.retentionDays ?? DEFAULT_EVIDENCE_RETENTION_DAYS;
  if (
    !input.evidenceId ||
    !input.logisticaId ||
    !input.routeStopId ||
    !input.eventId ||
    !input.createdByUserId ||
    !input.createdByDeviceId ||
    Number.isNaN(input.capturedAt.getTime()) ||
    !Number.isFinite(input.capturedLat) ||
    !Number.isFinite(input.capturedLng) ||
    input.capturedLat < -90 ||
    input.capturedLat > 90 ||
    input.capturedLng < -180 ||
    input.capturedLng > 180 ||
    !Number.isInteger(retentionDays) ||
    retentionDays <= 0
  ) {
    throw new MobileDriverError("INVALID_INPUT");
  }

  const encrypted = encryptDni(input.dni, {
    logisticaId: input.logisticaId,
    evidenceId: input.evidenceId,
    eventId: input.eventId,
  });
  const expiresAt = new Date(input.capturedAt);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + retentionDays);

  return {
    id: input.evidenceId,
    logisticaId: input.logisticaId,
    routeStopId: input.routeStopId,
    eventId: input.eventId,
    recipientFullName: normalizeRecipientFullName(input.recipientFullName),
    ...encrypted,
    comment: input.comment?.trim() || null,
    capturedAt: input.capturedAt,
    capturedLat: input.capturedLat,
    capturedLng: input.capturedLng,
    capturedAccuracy: input.capturedAccuracy ?? null,
    expiresAt,
    createdByUserId: input.createdByUserId,
    createdByDeviceId: input.createdByDeviceId,
  };
}
