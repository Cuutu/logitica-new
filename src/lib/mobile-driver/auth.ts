import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { DriverDevicePlatform } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { MobileDriverError } from "@/lib/mobile-driver/errors";
import { findUserByLoginIdentifier } from "@/lib/portal-login.server";

const MOBILE_SESSION_DAYS = 30;

interface MobileDriverEligibilityInput {
  role: string;
  userActive: boolean;
  driverActive: boolean | null;
  hasDriver: boolean;
  hasLogistica: boolean;
  logisticaActive: boolean | null;
}

export interface MobileAuthContext {
  sessionId: string;
  userId: string;
  choferId: string;
  logisticaId: string;
  deviceId: string | null;
}

export function isEligibleMobileDriver(input: MobileDriverEligibilityInput) {
  const roleOk =
    input.role === "CHOFER" ||
    input.role === "ADMIN" ||
    input.role === "SUPERVISOR";
  return (
    roleOk &&
    input.userActive &&
    input.hasDriver &&
    input.driverActive === true &&
    input.hasLogistica &&
    input.logisticaActive !== false
  );
}

export function hashMobileToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export async function createMobileDriverSession(input: {
  email: string;
  password: string;
  installationId: string;
  platform: DriverDevicePlatform;
  appVersion?: string;
}) {
  const identifier = input.email.trim();
  if (!identifier || !input.password || !input.installationId.trim()) {
    throw new MobileDriverError("AUTH_INVALID");
  }

  const user = await findUserByLoginIdentifier(identifier);

  const isEligible =
    user != null &&
    isEligibleMobileDriver({
      role: user.rol,
      userActive: user.activo,
      driverActive: user.chofer?.activo ?? null,
      hasDriver: user.chofer != null,
      hasLogistica:
        user.logisticaId != null &&
        user.logisticaId === user.chofer?.logisticaId,
      logisticaActive: user.logistica?.activa ?? null,
    });

  if (!isEligible || !user?.chofer) {
    throw new MobileDriverError("AUTH_INVALID");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password);
  if (!passwordMatches) throw new MobileDriverError("AUTH_INVALID");

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashMobileToken(rawToken);
  const expiresAt = new Date(
    Date.now() + MOBILE_SESSION_DAYS * 24 * 60 * 60 * 1000,
  );
  const now = new Date();

  const created = await prisma.$transaction(async (tx) => {
    const device = await tx.driverDevice.upsert({
      where: { installationId: input.installationId.trim() },
      create: {
        choferId: user.chofer!.id,
        installationId: input.installationId.trim(),
        platform: input.platform,
        appVersion: input.appVersion?.trim() || null,
        environment:
          process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
        lastSeenAt: now,
      },
      update: {
        choferId: user.chofer!.id,
        platform: input.platform,
        appVersion: input.appVersion?.trim() || null,
        enabled: true,
        revokedAt: null,
        lastSeenAt: now,
      },
    });

    await tx.mobileSession.updateMany({
      where: { deviceId: device.id, revokedAt: null },
      data: { revokedAt: now },
    });

    const session = await tx.mobileSession.create({
      data: {
        userId: user.id,
        deviceId: device.id,
        tokenHash,
        expiresAt,
        lastUsedAt: now,
      },
    });

    return { session, device };
  });

  return {
    token: rawToken,
    tokenType: "Bearer" as const,
    expiresAt: expiresAt.toISOString(),
    driver: {
      id: user.chofer.id,
      name: user.nombre,
      logisticaId: user.chofer.logisticaId,
      logisticaName: user.chofer.logistica.nombre,
    },
    device: {
      id: created.device.id,
      installationId: created.device.installationId,
    },
  };
}

function bearerToken(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new MobileDriverError("AUTH_EXPIRED");
  }
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) throw new MobileDriverError("AUTH_EXPIRED");
  return token;
}

export async function requireMobileDriver(request: Request): Promise<MobileAuthContext> {
  const tokenHash = hashMobileToken(bearerToken(request));
  const now = new Date();

  const session = await prisma.mobileSession.findUnique({
    where: { tokenHash },
    include: {
      device: true,
      user: {
        include: {
          chofer: { include: { logistica: true } },
        },
      },
    },
  });

  const driver = session?.user.chofer;
  const isEligible =
    session != null &&
    session.revokedAt == null &&
    session.expiresAt > now &&
    session.device?.revokedAt == null &&
    session.device?.enabled !== false &&
    driver != null &&
    isEligibleMobileDriver({
      role: session.user.rol,
      userActive: session.user.activo,
      driverActive: driver?.activo ?? null,
      hasDriver: driver != null,
      hasLogistica:
        session.user.logisticaId != null &&
        session.user.logisticaId === driver?.logisticaId,
      logisticaActive: driver?.logistica.activa ?? null,
    });

  if (!isEligible || !session || !driver) {
    throw new MobileDriverError("AUTH_EXPIRED");
  }

  await prisma.$transaction([
    prisma.mobileSession.update({
      where: { id: session.id },
      data: { lastUsedAt: now },
    }),
    ...(session.deviceId
      ? [
          prisma.driverDevice.update({
            where: { id: session.deviceId },
            data: { lastSeenAt: now },
          }),
        ]
      : []),
  ]);

  return {
    sessionId: session.id,
    userId: session.userId,
    choferId: driver.id,
    logisticaId: driver.logisticaId,
    deviceId: session.deviceId,
  };
}

export async function revokeMobileDriverSession(request: Request) {
  const tokenHash = hashMobileToken(bearerToken(request));
  await prisma.mobileSession.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
