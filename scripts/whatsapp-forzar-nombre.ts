/**
 * Re-solicita display name y re-registra (sin SMS).
 * Uso: npx tsx scripts/whatsapp-forzar-nombre.ts [nombre] [pin]
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const id = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const name = process.argv[2]?.trim() || "Tukit";
const pin = process.argv[3]?.trim() || "878554";

if (!token || !id) {
  console.error("Faltan vars");
  process.exit(1);
}

const base = `https://graph.facebook.com/v21.0/${id}`;
const headers = {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
};

async function post(body: Record<string, string>) {
  const res = await fetch(base, { method: "POST", headers, body: JSON.stringify(body) });
  const json = await res.json();
  return { status: res.status, json };
}

async function get(fields: string) {
  const res = await fetch(`${base}?fields=${fields}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function main() {
  console.log("=== ANTES ===");
  console.log(JSON.stringify(await get("verified_name,new_display_name,new_name_status,name_status,code_verification_status"), null, 2));

  console.log("\n=== POST new_display_name ===");
  console.log(JSON.stringify(await post({ new_display_name: name }), null, 2));

  console.log("\n=== REGISTER ===");
  console.log(JSON.stringify(await post({ messaging_product: "whatsapp", pin }), null, 2));

  await new Promise((r) => setTimeout(r, 3000));

  console.log("\n=== DESPUÉS ===");
  console.log(JSON.stringify(await get("verified_name,new_display_name,new_name_status,name_status,code_verification_status"), null, 2));
}

main().catch(console.error);
