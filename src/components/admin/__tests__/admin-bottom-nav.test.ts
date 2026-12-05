import { describe, expect, it } from "vitest";
import {
  MAS_KEY,
  dividirBarraInferior,
  itemActivoBarra,
} from "@/components/admin/admin-bottom-nav";

// Misma forma que el menú principal (admin-nav), con ítems ocultos.
const ITEMS = [
  { href: "/admin/inicio", label: "Inicio", exact: true },
  { href: "/admin", label: "Dashboard", exact: true, hidden: true },
  { href: "/admin/en-vivo", label: "En vivo", hidden: true },
  { href: "/admin/envios", label: "Envíos" },
  { href: "/admin/asignacion", label: "Asignación" },
  { href: "/admin/integraciones", label: "Integraciones", hidden: true },
  { href: "/admin/etiquetas", label: "Etiquetas", hidden: true },
  { href: "/admin/rutas", label: "Rutas" },
  { href: "/admin/informes", label: "Informes" },
  { href: "/admin/liquidaciones", label: "Liquidaciones" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/choferes", label: "Choferes" },
  { href: "/admin/auditoria", label: "Auditoría", hidden: true },
];

describe("dividirBarraInferior", () => {
  it("barra fija: Inicio · Envíos · Asignación · Rutas", () => {
    const { principales } = dividirBarraInferior(ITEMS);
    expect(principales.map((i) => i.label)).toEqual([
      "Inicio",
      "Envíos",
      "Asignación",
      "Rutas",
    ]);
  });

  it("Más: el resto de las secciones visibles, sin las ocultas", () => {
    const { mas } = dividirBarraInferior(ITEMS);
    expect(mas.map((i) => i.label)).toEqual([
      "Informes",
      "Liquidaciones",
      "Clientes",
      "Choferes",
    ]);
  });

  it("si una sección fija está oculta, no aparece en la barra", () => {
    const items = ITEMS.map((i) =>
      i.href === "/admin/asignacion" ? { ...i, hidden: true } : i,
    );
    const { principales, mas } = dividirBarraInferior(items);
    expect(principales.map((i) => i.label)).toEqual([
      "Inicio",
      "Envíos",
      "Rutas",
    ]);
    expect(mas.some((i) => i.label === "Asignación")).toBe(false);
  });
});

describe("itemActivoBarra", () => {
  const { principales, mas } = dividirBarraInferior(ITEMS);

  it("sección fija activa (incluye subrutas)", () => {
    expect(itemActivoBarra("/admin/envios/abc", principales, mas)).toBe(
      "/admin/envios",
    );
    expect(itemActivoBarra("/admin/inicio", principales, mas)).toBe(
      "/admin/inicio",
    );
  });

  it("secciones de Más marcan Más", () => {
    expect(itemActivoBarra("/admin/liquidaciones/1", principales, mas)).toBe(
      MAS_KEY,
    );
  });

  it("rutas ocultas no marcan nada", () => {
    expect(itemActivoBarra("/admin/etiquetas", principales, mas)).toBeNull();
    expect(itemActivoBarra("/admin", principales, mas)).toBeNull();
  });
});
