/**
 * Migra el +54 a la WABA destino (la que tiene plantillas aprobadas).
 *
 * ANTES:
 * 1. WhatsApp Manager → +54 → Configuración → Verificación en 2 pasos → DESACTIVAR
 * 2. WABA destino con método de pago en Meta Business
 *
 * Uso:
 *   npx tsx scripts/whatsapp-migrate-waba.ts
 *   npx tsx scripts/whatsapp-migrate-waba.ts verify <NUEVO_PHONE_ID> <CODIGO_SMS>
 *   npx tsx scripts/whatsapp-migrate-waba.ts register <NUEVO_PHONE_ID>
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const DEST_WABA = process.env.WHATSAPP_DEST_WABA_ID?.trim() || "1486785759798253";
const CC = "54";
const PHONE = "91178258676";
const PIN = process.env.WHATSAPP_PIN?.trim() || "482910";
const API = "v21.0";

if (!token) {
  console.error("Falta WHATSAPP_ACCESS_TOKEN");
  process.exit(1);
}

async function postForm(path: string, fields: Record<string, string>) {
  const body = new URLSearchParams(fields);
  const res = await fetch(`https://graph.facebook.com/${API}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = await res.json();
  console.log(res.status, JSON.stringify(data, null, 2));
  return { res, data };
}

async function postJson(path: string, body: Record<string, string>) {
  const res = await fetch(`https://graph.facebook.com/${API}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  console.log(res.status, JSON.stringify(data, null, 2));
  return { res, data };
}

async function main() {
  const cmd = process.argv[2] ?? "migrate";

  if (cmd === "migrate") {
    console.log(`Migrando +${CC} ${PHONE} → WABA ${DEST_WABA}`);
    console.log("(Si falla: desactivá verificación 2 pasos del número en Manager)\n");
    await postForm(`${DEST_WABA}/phone_numbers`, {
      cc: CC,
      phone_number: PHONE,
      migrate_phone_number: "true",
    });
    console.log("\nSi devolvió id → anotá el nuevo Phone number ID.");
    console.log("Pedí SMS: npx tsx scripts/whatsapp-migrate-waba.ts request <NUEVO_PHONE_ID>");
    return;
  }

  if (cmd === "request") {
    const phoneId = process.argv[3];
    if (!phoneId) {
      console.error("Uso: ... request <PHONE_ID>");
      process.exit(1);
    }
    await postJson(`${phoneId}/request_code`, {
      code_method: "SMS",
      language: "es_AR",
    });
    return;
  }

  if (cmd === "verify") {
    const phoneId = process.argv[3];
    const code = process.argv[4];
    if (!phoneId || !code) {
      console.error("Uso: ... verify <PHONE_ID> <CODIGO>");
      process.exit(1);
    }
    await postJson(`${phoneId}/verify_code`, { code });
    console.log("\nLuego: npx tsx scripts/whatsapp-migrate-waba.ts register", phoneId);
    return;
  }

  if (cmd === "register") {
    const phoneId = process.argv[3];
    if (!phoneId) {
      console.error("Uso: ... register <PHONE_ID>");
      process.exit(1);
    }
    await postJson(`${phoneId}/register`, {
      messaging_product: "whatsapp",
      pin: PIN,
    });
    console.log(`\nActualizá .env.local:`);
    console.log(`WHATSAPP_PHONE_NUMBER_ID="${phoneId}"`);
    console.log(`\nVerificá: npx tsx scripts/whatsapp-diagnostico.ts`);
    return;
  }

  console.error("Comandos: migrate | request | verify | register");
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
