/**
 * Muestra qué WABA tiene tu número y qué plantillas hay en cada una.
 * Uso: npx tsx scripts/whatsapp-diagnostico.ts
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

if (!token || !phoneNumberId) {
  console.error("Faltan WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en .env.local");
  process.exit(1);
}

type Phone = {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  code_verification_status?: string;
};

type Template = {
  name: string;
  status: string;
  language: string;
};

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  return res.json() as Promise<T>;
}

async function main() {
  const phone = await getJson<Phone>(
    `https://graph.facebook.com/v21.0/${phoneNumberId}?fields=id,display_phone_number,verified_name,code_verification_status`,
  );

  if ("error" in phone) {
    console.error("Error leyendo teléfono:", phone);
    process.exit(1);
  }

  console.log("=== TU NÚMERO (el de .env.local) ===");
  console.log(`Phone number ID : ${phone.id}`);
  console.log(`Número          : ${phone.display_phone_number ?? "—"}`);
  console.log(`Nombre          : ${phone.verified_name ?? "—"}`);
  console.log(`Verificación    : ${phone.code_verification_status ?? "—"}`);

  const wabaIdsFromEnv = process.env.WHATSAPP_WABA_IDS?.split(/[,\s]+/).filter(Boolean) ?? [];
  const defaultWabaIds = ["1020334227372932", "1486785759798253"];
  const wabaIdsToScan = [...new Set([...wabaIdsFromEnv, ...defaultWabaIds])];

  let listedViaBusiness = false;

  const businesses = await getJson<{
    data?: Array<{ id: string; name: string }>;
    error?: { message: string };
  }>(`https://graph.facebook.com/v21.0/me/businesses?fields=id,name`);

  if (!businesses.error && businesses.data?.length) {
    listedViaBusiness = true;
    for (const biz of businesses.data) {
      const wabas = await getJson<{
        data?: Array<{ id: string; name: string }>;
      }>(
        `https://graph.facebook.com/v21.0/${biz.id}/owned_whatsapp_business_accounts?fields=id,name`,
      );
      for (const waba of wabas.data ?? []) {
        wabaIdsToScan.push(waba.id);
      }
    }
  }

  const uniqueWabaIds = [...new Set(wabaIdsToScan)];

  console.log("\n=== CUENTAS WHATSAPP ===\n");

  let wabaConTuNumero: string | null = null;

  for (const wabaId of uniqueWabaIds) {
    const waba = await getJson<{ id?: string; name?: string; error?: { message: string } }>(
      `https://graph.facebook.com/v21.0/${wabaId}?fields=id,name`,
    );

    if (waba.error) {
      console.log(`WABA ${wabaId}: sin acceso (${waba.error.message})`);
      console.log("");
      continue;
    }

    const phones = await getJson<{ data?: Phone[] }>(
      `https://graph.facebook.com/v21.0/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name`,
    );

    const templates = await getJson<{ data?: Template[] }>(
      `https://graph.facebook.com/v21.0/${wabaId}/message_templates?limit=30&fields=name,status,language`,
    );

    const tieneTuNumero = phones.data?.some((p) => p.id === phoneNumberId) ?? false;
    if (tieneTuNumero) wabaConTuNumero = wabaId;

    const marker = tieneTuNumero ? "  ← TU +54 ESTÁ ACÁ (creá plantillas acá)" : "";

    console.log(`${waba.name ?? "Sin nombre"} (WABA ${wabaId})${marker}`);
    console.log(
      `  Números: ${
        phones.data?.length
          ? phones.data.map((p) => `${p.display_phone_number} [${p.id}]`).join(", ")
          : "ninguno"
      }`,
    );

    const tpl = templates.data ?? [];
    if (tpl.length === 0) {
      console.log("  Plantillas: ninguna");
    } else {
      console.log("  Plantillas:");
      for (const t of tpl) {
        console.log(`    ${t.status.padEnd(10)} | ${t.language.padEnd(6)} | ${t.name}`);
      }
    }
    console.log("");
  }

  if (!listedViaBusiness) {
    console.log("(Tip: si falta alguna WABA, agregá WHATSAPP_WABA_IDS=id1,id2 en .env.local)\n");
  }

  console.log("=== QUÉ HACER ===");
  if (wabaConTuNumero) {
    console.log(`Creá plantillas en WABA ${wabaConTuNumero} (marcada arriba).`);
    console.log(`Verificar: npx tsx scripts/list-whatsapp-templates.ts ${wabaConTuNumero}`);
  } else {
    console.log("No encontré WABA con tu Phone number ID. Revisá token permisos business.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
