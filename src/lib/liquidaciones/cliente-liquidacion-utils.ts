export function toMoney(n: { toString(): string } | number | null | undefined) {
  return n == null ? 0 : Number(n);
}

export function totalACobrar(liq: {
  total: { toString(): string } | number;
  saldoAnterior?: { toString(): string } | number | null;
}) {
  return toMoney(liq.total) + toMoney(liq.saldoAnterior);
}

export function saldoPendiente(liq: {
  total: { toString(): string } | number;
  saldoAnterior?: { toString(): string } | number | null;
  montoPagado?: { toString(): string } | number | null;
}) {
  return Math.max(0, totalACobrar(liq) - toMoney(liq.montoPagado));
}
