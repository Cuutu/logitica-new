import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  parseDateKeyAsArEndExclusive,
  parseDateKeyAsArStart,
} from "@/lib/timezone-ar";

export type AuditoriaLogRow = {
  id: string;
  createdAt: string;
  accion: string;
  entidad: string;
  entidadId: string | null;
  detalle: string | null;
  userNombre: string;
  userEmail: string;
  userRol: string;
  logisticaId: string | null;
  logisticaNombre: string | null;
  logisticaSlug: string | null;
};

export type AuditoriaFilters = {
  q?: string;
  logisticaId?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
};

const PAGE_SIZE = 50;

export async function getSuperadminAuditoria(input: AuditoriaFilters & {
  page?: number;
}) {
  const page = Math.max(1, input.page ?? 1);
  const where: Prisma.AuditLogWhereInput = {};

  if (input.logisticaId && input.logisticaId !== "todas") {
    where.logisticaId = input.logisticaId;
  }
  if (input.accion && input.accion !== "todas") {
    where.accion = input.accion;
  }
  if (input.desde || input.hasta) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (input.desde && /^\d{4}-\d{2}-\d{2}$/.test(input.desde)) {
      createdAt.gte = parseDateKeyAsArStart(input.desde);
    }
    if (input.hasta && /^\d{4}-\d{2}-\d{2}$/.test(input.hasta)) {
      createdAt.lt = parseDateKeyAsArEndExclusive(input.hasta);
    }
    where.createdAt = createdAt;
  }
  if (input.q?.trim()) {
    const q = input.q.trim();
    where.OR = [
      { accion: { contains: q, mode: "insensitive" } },
      { entidad: { contains: q, mode: "insensitive" } },
      { detalle: { contains: q, mode: "insensitive" } },
      { user: { nombre: { contains: q, mode: "insensitive" } } },
      { user: { email: { contains: q, mode: "insensitive" } } },
      { logistica: { nombre: { contains: q, mode: "insensitive" } } },
      { logistica: { slug: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [total, logs, logisticas, acciones] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { nombre: true, email: true, rol: true } },
        logistica: { select: { id: true, nombre: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.logistica.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, slug: true },
    }),
    prisma.auditLog.findMany({
      distinct: ["accion"],
      select: { accion: true },
      orderBy: { accion: "asc" },
      take: 200,
    }),
  ]);

  const rows: AuditoriaLogRow[] = logs.map((l) => ({
    id: l.id,
    createdAt: l.createdAt.toISOString(),
    accion: l.accion,
    entidad: l.entidad,
    entidadId: l.entidadId,
    detalle: l.detalle,
    userNombre: l.user.nombre,
    userEmail: l.user.email,
    userRol: l.user.rol,
    logisticaId: l.logisticaId,
    logisticaNombre: l.logistica?.nombre ?? null,
    logisticaSlug: l.logistica?.slug ?? null,
  }));

  return {
    rows,
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    logisticas,
    acciones: acciones.map((a) => a.accion).filter(Boolean),
  };
}
