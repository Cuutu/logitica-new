import { describe, expect, it } from "vitest";
import {
  buildPreviewAsignacion,
  findMatchingReglas,
  pickChoferFromCandidates,
} from "@/lib/asignacion/reglas";
import {
  insertVertexSmart,
  pointInPolygon,
  type LatLng,
} from "@/lib/asignacion/polygon";

const polyJuan: LatLng[] = [
  [-34.62, -58.45],
  [-34.62, -58.42],
  [-34.64, -58.42],
  [-34.64, -58.45],
];

const polyPedro: LatLng[] = [
  [-34.62, -58.435],
  [-34.62, -58.40],
  [-34.64, -58.40],
  [-34.64, -58.435],
];

describe("insertVertexSmart", () => {
  it("append si hay menos de 3", () => {
    const r = insertVertexSmart(
      [
        [-34.62, -58.45],
        [-34.62, -58.42],
      ],
      [-34.64, -58.42],
      false,
    );
    expect(r).toHaveLength(3);
    expect(r[2]).toEqual([-34.64, -58.42]);
  });

  it("inserta en el borde más cercano, no al final a ciegas", () => {
    const tri: LatLng[] = [
      [-34.62, -58.45],
      [-34.62, -58.42],
      [-34.64, -58.435],
    ];
    const midTop: LatLng = [-34.6205, -58.435];
    const r = insertVertexSmart(tri, midTop, true);
    expect(r).toHaveLength(4);
    expect(r[1]).toEqual(midTop);
    expect(r[0]).toEqual(tri[0]);
    expect(r[2]).toEqual(tri[1]);
  });
});

describe("pointInPolygon", () => {
  it("detecta dentro / fuera", () => {
    expect(pointInPolygon(-34.63, -58.435, polyJuan)).toBe(true);
    expect(pointInPolygon(-34.5, -58.3, polyJuan)).toBe(false);
  });
});

describe("findMatchingReglas + overlap", () => {
  const reglas = [
    { id: "r1", choferId: "c1", polygon: polyJuan, prioridad: 100 },
    { id: "r2", choferId: "c2", polygon: polyPedro, prioridad: 100 },
  ];

  it("punto solo en Juan", () => {
    const m = findMatchingReglas(-34.63, -58.445, reglas);
    expect(m.map((x) => x.choferId)).toEqual(["c1"]);
  });

  it("punto solo en Pedro", () => {
    const m = findMatchingReglas(-34.63, -58.41, reglas);
    expect(m.map((x) => x.choferId)).toEqual(["c2"]);
  });

  it("punto en overlap → ambos", () => {
    const m = findMatchingReglas(-34.63, -58.43, reglas);
    expect(m.map((x) => x.choferId).sort()).toEqual(["c1", "c2"]);
  });
});

describe("pickChoferFromCandidates", () => {
  it("elige menos carga en overlap", () => {
    expect(
      pickChoferFromCandidates({
        candidatos: [
          { choferId: "c1", prioridad: 100 },
          { choferId: "c2", prioridad: 100 },
        ],
        cargaByChofer: new Map([
          ["c1", 5],
          ["c2", 2],
        ]),
      }),
    ).toBe("c2");
  });
});

describe("buildPreviewAsignacion", () => {
  it("balancea overlap y reporta sin coords/regla", () => {
    const preview = buildPreviewAsignacion({
      envios: [
        { id: "e1", lat: -34.63, lng: -58.445 },
        { id: "e2", lat: -34.63, lng: -58.43 },
        { id: "e3", lat: -34.63, lng: -58.41 },
        { id: "e4", lat: null, lng: null },
        { id: "e5", lat: -34.5, lng: -58.3 },
      ],
      reglas: [
        { id: "r1", choferId: "c1", polygon: polyJuan },
        { id: "r2", choferId: "c2", polygon: polyPedro },
      ],
      cargaInicialByChofer: new Map([
        ["c1", 0],
        ["c2", 0],
      ]),
    });

    expect(preview.sinCoords).toEqual(["e4"]);
    expect(preview.sinRegla).toEqual(["e5"]);
    expect(preview.overlap).toEqual(["e2"]);
    expect(preview.asignaciones).toEqual([
      { choferId: "c1", envioIds: ["e1"] },
      { choferId: "c2", envioIds: ["e2", "e3"] },
    ]);
  });
});
