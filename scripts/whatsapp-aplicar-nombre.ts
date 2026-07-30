/**
 * Setea PIN, re-registra el número y aplica display name pendiente.
 * Uso: npx tsx scripts/whatsapp-aplicar-nombre.ts [PIN]
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const pin = process.argv[2]?.trim();

if (!token || !phoneNumberId) {
  console.error("Faltan WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en .env.local");
  process.exit(1);
}

if (!pin || !/^\d{6}$/.test(pin)) {
  console.error("Uso: npx tsx scripts/whatsapp-aplicar-nombre.ts 123456");
  process.exit(1);
}

const base = `https://graph.facebook.com/v21.0/${phoneNumberId}`;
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
  console.log(
    JSON.stringify(
      await get(
        "verified_name,new_display_name,new_name_status,code_verification_status,status",
      ),
      null,
      2,
    ),
  );

  console.log("\n=== SET PIN ===");
  console.log(JSON.stringify(await post({ pin }), null, 2));

  console.log("\n=== REGISTER ===");
  console.log(
    JSON.stringify(
      await post({ messaging_product: "whatsapp", pin }),
      null,
      2,
    ),
  );

  console.log("\n=== DESPUÉS ===");
  console.log(
    JSON.stringify(
      await get(
        "verified_name,new_display_name,new_name_status,code_verification_status,status",
      ),
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
