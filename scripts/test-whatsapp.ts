/**
 * Prueba rápida WhatsApp.
 * Uso: npx tsx scripts/test-whatsapp.ts 5491123456789
 *      npx tsx scripts/test-whatsapp.ts 5491123456789 envio_entregado Franco
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

async function main() {
  const to = process.argv[2]?.replace(/\D/g, "");
  if (!to) {
    console.error(
      "Uso: npx tsx scripts/test-whatsapp.ts <teléfono> [plantilla] [param1] [param2...]",
    );
    process.exit(1);
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateFromCli = process.argv[3]?.trim();
  const template =
    templateFromCli ||
    process.env.WHATSAPP_TEST_TEMPLATE?.trim() ||
    "hello_world";
  const bodyParams = templateFromCli ? process.argv.slice(4) : [];
  const lang = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en_US";
  const version = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";

  if (!token || !phoneNumberId) {
    console.error("Faltan WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en .env.local");
    process.exit(1);
  }

  const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

  const templatePayload: {
    name: string;
    language: { code: string };
    components?: Array<{
      type: "body";
      parameters: Array<{ type: "text"; text: string }>;
    }>;
  } = {
    name: template,
    language: { code: lang },
  };

  if (bodyParams.length > 0) {
    templatePayload.components = [
      {
        type: "body",
        parameters: bodyParams.map((text) => ({ type: "text" as const, text })),
      },
    ];
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: templatePayload,
    }),
  });

  const data = await res.json();
  console.log(res.status, JSON.stringify(data, null, 2));

  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
