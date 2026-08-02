import { describe, expect, it } from "vitest";

/** Mirror of exclusion rule: rutas en lineas no vuelven a liquidarse. */
function filterRutasElegibles(
  rutaIds: string[],
  yaLiquidadas: string[],
) {
  const set = new Set(yaLiquidadas);
  return rutaIds.filter((id) => !set.has(id));
}

describe("chofer liquidacion rutas elegibles", () => {
  it("excluye rutas ya liquidadas", () => {
    expect(
      filterRutasElegibles(["a", "b", "c"], ["b"]),
    ).toEqual(["a", "c"]);
  });

  it("deja todas si no hay liquidadas", () => {
    expect(filterRutasElegibles(["a", "b"], [])).toEqual(["a", "b"]);
  });
});
