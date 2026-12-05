import type { Prisma } from "@/generated/prisma/client";

/**
 * Marca de la contraseña vigente que viaja en el JWT: el momento del último
 * cambio en ms, o null si nunca se cambió desde que existe el campo.
 */
export function marcaPassword(changedAt: Date | null | undefined): number | null {
  return changedAt ? changedAt.getTime() : null;
}

/**
 * Una sesión sigue valiendo si se emitió con la contraseña actual. Los tokens
 * anteriores a esta marca (sin el claim) valen mientras nadie cambie la
 * contraseña: en cuanto cambia, dejan de coincidir.
 */
export function sesionVigenteSegunPassword(
  marcaToken: number | null | undefined,
  changedAt: Date | null | undefined,
): boolean {
  return (marcaToken ?? null) === marcaPassword(changedAt);
}

type DatosExtraUsuario = Omit<
  Prisma.UserUpdateInput,
  "password" | "passwordChangedAt"
>;

/**
 * Guarda la contraseña nueva y cierra las demás sesiones: las web dejan de
 * coincidir con la marca y las de la app del chofer quedan revocadas.
 * Llamar dentro de una transacción.
 */
export async function guardarPasswordNueva(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    hash: string;
    now?: Date;
    data?: DatosExtraUsuario;
  },
): Promise<Date> {
  const now = input.now ?? new Date();
  await tx.user.update({
    where: { id: input.userId },
    data: { ...input.data, password: input.hash, passwordChangedAt: now },
  });
  await tx.mobileSession.updateMany({
    where: { userId: input.userId, revokedAt: null },
    data: { revokedAt: now },
  });
  return now;
}
