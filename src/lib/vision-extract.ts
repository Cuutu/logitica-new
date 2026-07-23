export type ExtractedPedido = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  /** Nro de pedido / orden / # en etiqueta */
  numeroPedido?: string;
  notas?: string;
};

const SYSTEM_PROMPT = `Sos un lector OCR de logística en Argentina.
Leé la imagen COMPLETA: etiqueta de envío pegada en bolsa, sticker, captura WhatsApp, Excel, ML, lista, foto de papel, etc.

Devolvé SOLO JSON válido:
{
  "pedidos": [
    {
      "destinatario": "nombre completo del receptor",
      "telefono": "solo dígitos o con +54, vacío si no hay",
      "email": "email o vacío",
      "direccion": "calle y número, lote/depto, barrio, localidad, provincia, CP",
      "numeroPedido": "número de pedido/orden/# sin inventar, o vacío",
      "notas": "cualquier otro dato útil (piso, entre calles, referencias, ítems)"
    }
  ]
}

Reglas OBLIGATORIAS:
- Extraé TODO lo legible. No inventes. No omitas.
- Etiquetas tipo "#449 Nombre" → numeroPedido="449", destinatario="Nombre"
- Teléfono con ícono 📞 o "Tel" → telefono
- Dirección: una sola línea completa (calle, lote, barrio, ciudad, provincia, CP 1624)
- Incluí CP / código postal en direccion si aparece
- Un objeto por envío/etiqueta distinta en la imagen
- Si hay sombra o ángulo raro, igual leé el texto visible
- Si falta un campo, string vacío
- Sin markdown, sin texto fuera del JSON`;

export const CSV_NORMALIZE_PROMPT = `Sos un normalizador de planillas de envíos para logística en Argentina.
Te paso el contenido crudo de un CSV/Excel (headers + filas).
Devolvé SOLO JSON válido:
{
  "pedidos": [
    {
      "destinatario": "nombre completo del receptor",
      "telefono": "teléfono o vacío",
      "email": "email o vacío",
      "direccion": "calle, número, barrio, ciudad, CP",
      "cliente": "nombre de la tienda/empresa dueña del envío, o vacío",
      "numeroPedido": "nro pedido/orden si hay, o vacío",
      "notas": "opcional"
    }
  ]
}
Reglas:
- Un objeto por fila/pedido útil
- Mapeá columnas aunque tengan nombres raros (Nombre, Destino, Addr, Tel, #, Order, etc.)
- Dirección completa para geocodificar en Argentina
- Ignorá filas vacías, totales o basura
- Sin markdown, sin texto extra`;

/** Junta nro de pedido + notas para guardar en el envío. */
export function buildEnvioNotas(p: {
  numeroPedido?: string;
  notas?: string;
}): string | undefined {
  const parts: string[] = [];
  const nro = p.numeroPedido?.trim().replace(/^#/, "");
  if (nro) parts.push(`Pedido #${nro}`);
  if (p.notas?.trim()) parts.push(p.notas.trim());
  return parts.length ? parts.join(" · ") : undefined;
}

function parsePedidosJson(raw: string): ExtractedPedido[] {
  const cleaned = raw.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as {
    pedidos?: Array<ExtractedPedido & Record<string, string | undefined>>;
  };
  if (!Array.isArray(parsed.pedidos)) {
    throw new Error("Formato de respuesta inválido");
  }
  return parsed.pedidos
    .map((p) => {
      const numeroPedido = (
        p.numeroPedido ||
        p.numero_pedido ||
        p.pedido ||
        p.orden ||
        ""
      )
        .toString()
        .trim()
        .replace(/^#/, "");

      return {
        destinatario: (p.destinatario ?? "").trim(),
        telefono: p.telefono?.toString().trim() || undefined,
        email: p.email?.toString().trim() || undefined,
        direccion: (p.direccion ?? "").trim(),
        numeroPedido: numeroPedido || undefined,
        notas: p.notas?.toString().trim() || undefined,
      };
    })
    .filter((p) => p.destinatario || p.direccion);
}

function openRouterKey() {
  return process.env.OPENROUTER_API_KEY?.trim() || "";
}

/** Texto/CSV: DeepSeek barato. */
function openRouterTextModel() {
  return (
    process.env.OPENROUTER_MODEL?.trim() || "deepseek/deepseek-v4-flash"
  );
}

/**
 * Vision/OCR: modelo rápido por OpenRouter.
 * Override: OPENROUTER_VISION_MODEL
 */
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

function openRouterHeaders(key: string) {
  return {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "HTTP-Referer": siteReferer(),
    "X-Title": "tukit.app",
  };
}

async function extractWithOpenRouter(
  base64: string,
  mimeType: string,
): Promise<ExtractedPedido[]> {
  const key = openRouterKey();
  if (!key) throw new Error("NO_VISION_PROVIDER");

  const model = openRouterVisionModel();
  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: SYSTEM_PROMPT },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64}`,
              detail: "low",
            },
          },
        ],
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
    max_tokens: 2048,
  };

  // Solo DeepSeek usa reasoning effort
  if (model.includes("deepseek")) {
    body.reasoning = { effort: "none" };
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: openRouterHeaders(key),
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
  return parsePedidosJson(content);
}

async function extractWithOpenAI(
  base64: string,
  mimeType: string,
): Promise<ExtractedPedido[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("NO_VISION_PROVIDER");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: SYSTEM_PROMPT },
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
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI: ${err.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Sin respuesta del modelo");
  return parsePedidosJson(content);
}

async function extractWithGemini(
  base64: string,
  mimeType: string,
): Promise<ExtractedPedido[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("NO_VISION_PROVIDER");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: SYSTEM_PROMPT },
              { inline_data: { mime_type: mimeType, data: base64 } },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    },
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini: ${err.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Sin respuesta del modelo");
  return parsePedidosJson(text);
}

export async function extractPedidosFromImage(
  buffer: Buffer,
  mimeType: string,
): Promise<ExtractedPedido[]> {
  if (!mimeType.startsWith("image/")) {
    throw new Error("Solo imágenes (PNG, JPG, WEBP)");
  }

  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error("Imagen muy grande (máx 8 MB)");
  }

  const base64 = buffer.toString("base64");
  const errors: string[] = [];

  // Vision fuerte primero (Gemini vía OpenRouter), no DeepSeek texto
  if (openRouterKey()) {
    try {
      const rows = await extractWithOpenRouter(base64, mimeType);
      if (rows.length) return rows;
      errors.push("OpenRouter: sin pedidos");
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "OpenRouter falló");
    }
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const rows = await extractWithOpenAI(base64, mimeType);
      if (rows.length) return rows;
      errors.push("OpenAI: sin pedidos");
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "OpenAI falló");
    }
  }

  if (process.env.GEMINI_API_KEY) {
    try {
      const rows = await extractWithGemini(base64, mimeType);
      if (rows.length) return rows;
      errors.push("Gemini: sin pedidos");
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "Gemini falló");
    }
  }

  if (!openRouterKey() && !process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
    throw new Error("NO_VISION_PROVIDER");
  }

  console.error("[extractPedidosFromImage]", errors.join(" | "));
  return [];
}

export type SpreadsheetAiRow = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  cliente?: string;
  numeroPedido?: string;
  notas?: string;
};

function parseSpreadsheetAiJson(raw: string): SpreadsheetAiRow[] {
  const cleaned = raw.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as { pedidos?: SpreadsheetAiRow[] };
  if (!Array.isArray(parsed.pedidos)) {
    throw new Error("Formato de respuesta inválido");
  }
  return parsed.pedidos
    .map((p) => ({
      destinatario: (p.destinatario ?? "").trim(),
      telefono: p.telefono?.trim() || undefined,
      email: p.email?.trim() || undefined,
      direccion: (p.direccion ?? "").trim(),
      cliente: p.cliente?.trim() || undefined,
      numeroPedido: p.numeroPedido?.trim().replace(/^#/, "") || undefined,
      notas: p.notas?.trim() || undefined,
    }))
    .filter((p) => p.destinatario || p.direccion);
}

/** Normaliza CSV/Excel crudo con modelo texto (DeepSeek). */
export async function normalizeSpreadsheetWithAi(
  rawText: string,
): Promise<SpreadsheetAiRow[]> {
  const key = openRouterKey();
  if (!key) {
    if (process.env.OPENAI_API_KEY) {
      return normalizeSpreadsheetWithOpenAI(rawText);
    }
    throw new Error("NO_VISION_PROVIDER");
  }

  const clipped = rawText.slice(0, 40_000);
  const model = openRouterTextModel();
  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: `${CSV_NORMALIZE_PROMPT}\n\n---\nCONTENIDO:\n${clipped}`,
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
    headers: openRouterHeaders(key),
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
  return parseSpreadsheetAiJson(content);
}

async function normalizeSpreadsheetWithOpenAI(
  rawText: string,
): Promise<SpreadsheetAiRow[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("NO_VISION_PROVIDER");

  const clipped = rawText.slice(0, 80_000);
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `${CSV_NORMALIZE_PROMPT}\n\n---\nCONTENIDO:\n${clipped}`,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 8192,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI: ${err.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Sin respuesta del modelo");
  return parseSpreadsheetAiJson(content);
}

export function visionProviderConfigured() {
  return !!(
    openRouterKey() ||
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY
  );
}

const PLACE_RESOLVE_PROMPT = `Sos un experto en direcciones de Argentina (logística).
Dada una dirección con calle y/o código postal, devolvé SOLO JSON válido:
{
  "barrio": "barrio o zona si podés inferir con confianza, o vacío",
  "localidad": "ciudad, partido o CABA — obligatorio si podés inferirlo"
}
Reglas:
- Usá calle + CP para inferir barrio/localidad del AMBA o interior
- No inventes números de calle ni nombres de personas
- Si solo tenés CP, devolvé al menos localidad aproximada
- Si es CABA, localidad puede ser "CABA"
- Sin markdown, sin texto fuera del JSON`;

export async function resolvePlaceWithAi(direccion: string): Promise<{
  barrio: string | null;
  localidad: string | null;
}> {
  const key = openRouterKey();
  if (!key) {
    throw new Error("NO_VISION_PROVIDER");
  }

  const model = openRouterTextModel();
  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: `${PLACE_RESOLVE_PROMPT}\n\nDIRECCIÓN:\n${direccion.trim()}`,
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
    max_tokens: 256,
  };
  if (model.includes("deepseek")) {
    body.reasoning = { effort: "none" };
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: openRouterHeaders(key),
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

  const cleaned = content.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as {
    barrio?: string;
    localidad?: string;
  };

  return {
    barrio: parsed.barrio?.trim() || null,
    localidad: parsed.localidad?.trim() || null,
  };
}

export function aiProviderLabel() {
  if (openRouterKey()) {
    return `OpenRouter (${openRouterVisionModel()} / ${openRouterTextModel()})`;
  }
  if (process.env.OPENAI_API_KEY) return "OpenAI";
  if (process.env.GEMINI_API_KEY) return "Gemini";
  return null;
}
