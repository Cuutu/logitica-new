export const DEFAULT_TARIFA_CLIENTE = 500;

export function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

export function buildTarifaByZona(
  tarifasZona: { zonaId: string; monto: { toString(): string } }[],
) {
  return new Map(tarifasZona.map((t) => [t.zonaId, toNum(t.monto)]));
}

export function montoEnvioCliente(
  zonaId: string | null,
  tarifaByZona: Map<string, number>,
  fallback: number,
) {
  return (zonaId ? tarifaByZona.get(zonaId) : undefined) ?? fallback;
}
