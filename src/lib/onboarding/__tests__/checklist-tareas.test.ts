import { describe, expect, it } from "vitest";
import {
  CHECKLIST_TAREAS,
  buildChecklistTareas,
  type ChecklistSenales,
} from "@/lib/onboarding/checklist-tareas";

const nada: ChecklistSenales = {
  tieneCliente: false,
  tieneChoferOInvitacion: false,
  tieneEnvios: false,
  tieneRutaDespachada: false,
  tieneEntrega: false,
};

describe("checklist de primeros pasos", () => {
  it("cada tarea tiene verbo, destino concreto y link propio", () => {
    const { tareas } = buildChecklistTareas(nada);
    expect(tareas.map((t) => t.id)).toEqual([
      "cliente",
      "chofer",
      "envios",
      "ruta",
      "entrega",
    ]);
    expect(tareas.map((t) => t.href)).toEqual([
      "/admin/clientes",
      "/admin/choferes",
      "/admin/envios",
      "/admin/asignacion",
      "/admin/en-vivo",
    ]);
    for (const t of tareas) {
      expect(t.label).toMatch(/^(Creá|Invitá|Cargá|Asigná|Completá) /);
      expect(t.cta.length).toBeGreaterThan(0);
      expect(t.guiaHref?.startsWith("/ayuda/")).toBe(true);
    }
  });

  it("sin datos: 0% y la primera tarea es la actual", () => {
    const r = buildChecklistTareas(nada);
    expect(r.porcentaje).toBe(0);
    expect(r.completo).toBe(false);
    expect(r.actual?.id).toBe("cliente");
    expect(r.tareas.filter((t) => t.current)).toHaveLength(1);
  });

  it("marca hechas según datos reales, aunque se hagan fuera de orden", () => {
    const r = buildChecklistTareas({
      ...nada,
      tieneChoferOInvitacion: true,
      tieneEnvios: true,
    });
    expect(r.tareas.find((t) => t.id === "chofer")?.done).toBe(true);
    expect(r.tareas.find((t) => t.id === "envios")?.done).toBe(true);
    expect(r.actual?.id).toBe("cliente");
    expect(r.hechas).toBe(2);
    expect(r.porcentaje).toBe(40);
  });

  it("se completa con la primera entrega (no exige reoperar)", () => {
    const r = buildChecklistTareas({
      tieneCliente: true,
      tieneChoferOInvitacion: true,
      tieneEnvios: true,
      tieneRutaDespachada: true,
      tieneEntrega: true,
    });
    expect(r.completo).toBe(true);
    expect(r.porcentaje).toBe(100);
    expect(r.actual).toBeNull();
    expect(r.tareas.some((t) => t.current)).toBe(false);
  });

  it("la última pendiente queda como actual", () => {
    const r = buildChecklistTareas({
      tieneCliente: true,
      tieneChoferOInvitacion: true,
      tieneEnvios: true,
      tieneRutaDespachada: true,
      tieneEntrega: false,
    });
    expect(r.actual?.id).toBe("entrega");
    expect(r.porcentaje).toBe(80);
    expect(r.completo).toBe(false);
  });

  it("define 5 tareas", () => {
    expect(CHECKLIST_TAREAS).toHaveLength(5);
  });
});
