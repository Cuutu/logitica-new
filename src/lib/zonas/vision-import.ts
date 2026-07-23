/**
 * Extrae cordones / zonas de una imagen de mapa tarifario vía OpenRouter.
 */

export type CordonesDraftZona = {
  nombre: string;
  matchKeys: string;
  orden: number;
  /** Precio sugerido si aparece en la imagen */
  precioHint?: number | null;
};

const CORDONES_PROMPT = `Sos un experto en logística del AMBA (Argentina).
Analizá esta imagen de mapa de cordones / zonas de entrega con leyenda de colores.

Devolvé SOLO JSON válido:
{
  "cordones": [
    {
      "nombre": "nombre del cordón (ej. CABA, 1° cordón, 2° cordón, 3° cordón)",
      "partidos": ["lista de partidos/localidades que pertenecen a ese cordón"],
      "precio": null
    }
  ]
}

Reglas:
- Un objeto por cordón/zona de la leyenda o colores del mapa
- "partidos": todos los municipios/partidos legibles en ese cordón (sin inventar)
- "precio": número si hay precios en la imagen; si no, null
- Ordená de adentro hacia afuera (CABA primero, luego 1°, 2°, 3°, etc.)
- Sin markdown, sin texto fuera del JSON`;

function openRouterKey() {
  return process.env.OPENROUTER_API_KEY?.trim() || "";
}

function openRouterVisionModel() {
  return (
    process.env.OPENROUTER_VISION_MODEL?.trim() ||
    "google/gemini-2.5-flash-lite"
  );
}

function siteReferer() {
  return (
    process.env.AUTH_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://tukit.app"
  );
}

function parseCordonesJson(raw: string): CordonesDraftZona[] {
  const cleaned = raw.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as {
    cordones?: Array<{
      nombre?: string;
      partidos?: string[] | string;
      precio?: number | string | null;
      matchKeys?: string;
    }>;
  };
  if (!Array.isArray(parsed.cordones) || parsed.cordones.length === 0) {
    throw new Error("No se detectaron cordones en la imagen");
  }

  return parsed.cordones
    .map((c, i) => {
      const nombre = (c.nombre ?? "").trim();
      let partidos: string[] = [];
      if (Array.isArray(c.partidos)) {
        partidos = c.partidos.map((p) => String(p).trim()).filter(Boolean);
      } else if (typeof c.partidos === "string") {
        partidos = c.partidos
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean);
      }
      const fromKeys = (c.matchKeys ?? "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const matchKeys = [...new Set([nombre, ...partidos, ...fromKeys])]
        .filter(Boolean)
        .join(",");

      let precioHint: number | null = null;
      if (c.precio != null && c.precio !== "") {
        const n = Number(String(c.precio).replace(",", "."));
        if (Number.isFinite(n) && n >= 0) precioHint = n;
      }

      return {
        nombre,
        matchKeys,
        orden: (i + 1) * 10,
        precioHint,
      };
    })
    .filter((c) => c.nombre.length > 0);
}

export async function extractCordonesFromImage(
  base64: string,
  mimeType: string,
): Promise<CordonesDraftZona[]> {
  const key = openRouterKey();
  if (!key) throw new Error("NO_VISION_PROVIDER");

  const model = openRouterVisionModel();
  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: CORDONES_PROMPT },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64}`,
              detail: "high",
            },
          },
        ],
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
    max_tokens: 4096,
  };

  if (model.includes("deepseek")) {
    body.reasoning = { effort: "none" };
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": siteReferer(),
      "X-Title": "tukit.app",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenRouter: ${err.slice(0, 240)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Sin respuesta del modelo");
  return parseCordonesJson(content);
}
