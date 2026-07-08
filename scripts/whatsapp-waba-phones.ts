import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const wabaIds = process.argv.slice(2);

if (!token || wabaIds.length === 0) {
  console.error("Uso: npx tsx scripts/whatsapp-waba-phones.ts <WABA_ID> [...]");
  process.exit(1);
}

async function main() {
  for (const wabaId of wabaIds) {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,code_verification_status`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const data = await res.json();
    console.log(`\nWABA ${wabaId}:`);
    console.log(JSON.stringify(data, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
