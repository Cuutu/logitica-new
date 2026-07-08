export type ExtractedPedido = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  notas?: string;
};

const SYSTEM_PROMPT = `Sos un extractor de pedidos de logística en Argentina.
Analizá la imagen (captura de WhatsApp, Excel, Mercado Libre, lista manual, etc.)
y devolvé SOLO JSON válido con esta forma exacta:
{
  "pedidos": [
    {
      "destinatario": "nombre completo",
      "telefono": "+54911... o vacío",
      "direccion": "calle, número, barrio, ciudad",
      "notas": "opcional"
    }
  ]
}
Reglas:
- Un objeto por pedido/envío distinto
- Ignorá encabezados, totales, logos
- Dirección lo más completa posible para geocodificar en Argentina
- Si falta dato, string vacío
- Sin markdown, sin texto extra`;

function parsePedidosJson(raw: string): ExtractedPedido[] {
  const cleaned = raw.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as {
    pedidos?: ExtractedPedido[];
  };
  if (!Array.isArray(parsed.pedidos)) {
    throw new Error("Formato de respuesta inválido");
  }
  return parsed.pedidos
    .map((p) => ({
      destinatario: (p.destinatario ?? "").trim(),
      telefono: p.telefono?.trim() || undefined,
      email: p.email?.trim() || undefined,
      direccion: (p.direccion ?? "").trim(),
      notas: p.notas?.trim() || undefined,
    }))
    .filter((p) => p.destinatario || p.direccion);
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

  if (process.env.OPENAI_API_KEY) {
    return extractWithOpenAI(base64, mimeType);
  }
  if (process.env.GEMINI_API_KEY) {
    return extractWithGemini(base64, mimeType);
  }

  throw new Error("NO_VISION_PROVIDER");
}

export function visionProviderConfigured() {
  return !!(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
}
