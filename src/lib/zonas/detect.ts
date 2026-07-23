import { googleReverseGeocodeLabels } from "@/lib/geocoding-google";

export type ZonaMatchable = {
  id: string;
  nombre: string;
  matchKeys: string;
  orden: number;
  activo: boolean;
};

/** Cordones AMBA estándar (CABA / 1° / 2° / 3°) — seed editable */
export const ZONAS_AMBA_SEED: {
  nombre: string;
  matchKeys: string;
  orden: number;
}[] = [
  {
    nombre: "CABA",
    matchKeys:
      "CABA,Capital Federal,Ciudad Autónoma de Buenos Aires,Ciudad Autonoma de Buenos Aires,Buenos Aires CABA",
    orden: 10,
  },
  {
    nombre: "1° cordón",
    matchKeys:
      "1° cordón,1er cordón,Primer cordón,Vicente López,Vicente Lopez,San Isidro,San Fernando,San Martín,San Martin,Tres de Febrero,Hurlingham,Ituzaingó,Ituzaingo,Morón,Moron,La Matanza,Matanza Norte,Lomas de Zamora,Lanús,Lanus,Avellaneda",
    orden: 20,
  },
  {
    nombre: "2° cordón",
    matchKeys:
      "2° cordón,2do cordón,Segundo cordón,Tigre,Nordelta,Malvinas Argentinas,José C. Paz,Jose C Paz,San Miguel,Moreno,Merlo,Matanza Sur,Ezeiza,Esteban Echeverría,Esteban Echeverria,Almirante Brown,Florencio Varela,Quilmes,Berazategui",
    orden: 30,
  },
  {
    nombre: "3° cordón",
    matchKeys:
      "3° cordón,3er cordón,Tercer cordón,Zárate,Zarate,Campana,Escobar,Pilar,Luján,Lujan,General Rodríguez,General Rodriguez,Marcos Paz,Cañuelas,Canuelas,San Vicente,Presidente Perón,Presidente Peron,Ensenada,Berisso,La Plata",
    orden: 40,
  },
];

/** Nombres viejos del seed anterior — se desactivan al reseedar AMBA */
export const ZONAS_AMBA_LEGACY_NAMES = [
  "GBA Norte",
  "GBA Sur",
  "GBA Oeste",
  "Tigre",
] as const;

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function zonaAliases(z: ZonaMatchable): string[] {
  const parts = `${z.nombre},${z.matchKeys}`
    .split(",")
    .map((p) => normalize(p))
    .filter(Boolean);
  return [...new Set(parts)].sort((a, b) => b.length - a.length);
}

/** Match texto (dirección o labels reverse) contra zonas activas. */
export function matchZonaFromText(
  text: string,
  zonas: ZonaMatchable[],
): string | null {
  const haystack = normalize(text);
  if (!haystack) return null;

  const activas = zonas
    .filter((z) => z.activo)
    .slice()
    .sort((a, b) => a.orden - b.orden);

  for (const z of activas) {
    for (const alias of zonaAliases(z)) {
      if (alias.length < 3) continue;
      if (haystack.includes(alias)) return z.id;
    }
  }
  return null;
}

export async function detectZonaId(input: {
  direccion: string;
  lat?: number | null;
  lng?: number | null;
  zonas: ZonaMatchable[];
}): Promise<string | null> {
  const { direccion, lat, lng, zonas } = input;
  if (!zonas.some((z) => z.activo)) return null;

  const fromAddr = matchZonaFromText(direccion, zonas);
  if (fromAddr) return fromAddr;

  if (
    lat != null &&
    lng != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    const labels = await googleReverseGeocodeLabels(lat, lng);
    if (labels.length) {
      const fromGeo = matchZonaFromText(labels.join(", "), zonas);
      if (fromGeo) return fromGeo;
    }
  }

  return null;
}
