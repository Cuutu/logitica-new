import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const wabaId = process.argv[2]?.trim() || "1020334227372932";

if (!token) {
  console.error("Falta WHATSAPP_ACCESS_TOKEN en .env.local");
  process.exit(1);
}

async function main() {
  const url = `https://graph.facebook.com/v21.0/${wabaId}/message_templates?limit=50&fields=name,status,language,category`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as {
    data?: Array<{ name: string; status: string; language: string; category: string }>;
    error?: { message: string };
  };

  if (!res.ok) {
    console.error(res.status, JSON.stringify(data, null, 2));
    process.exit(1);
  }

  if (!data.data?.length) {
    console.log("Sin plantillas (o WABA ID incorrecto). Probá otro WABA:");
    console.log("  npx tsx scripts/list-whatsapp-templates.ts <WABA_ID>");
    return;
  }

  for (const t of data.data) {
    console.log(`${t.status.padEnd(12)} | ${t.language.padEnd(8)} | ${t.name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
