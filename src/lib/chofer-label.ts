import type { Rol } from "@/generated/prisma/client";
import { choferBadgeFromUserRol } from "@/lib/capabilities";

export function formatChoferOptionLabel(
  nombre: string,
  rol?: Rol | null,
): string {
  const badge = choferBadgeFromUserRol(rol);
  return badge ? `${nombre} · ${badge}` : nombre;
}
