import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const id = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const waba = "1020334227372932";

if (!token || !id) {
  console.error("Faltan vars");
  process.exit(1);
}

const headers = { Authorization: `Bearer ${token}` };

async function get(url: string) {
  const res = await fetch(url, { headers });
  const json = await res.json();
  console.log(`\nGET ${url}`);
  console.log(`status ${res.status}`);
  console.log(JSON.stringify(json, null, 2));
  return { status: res.status, json };
}

async function post(url: string, body?: Record<string, string>) {
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  console.log(`\nPOST ${url}`);
  console.log(`status ${res.status}`);
  console.log(JSON.stringify(json, null, 2));
  return { status: res.status, json };
}

async function main() {
  const fields = [
    "id",
    "display_phone_number",
    "verified_name",
    "name_status",
    "new_display_name",
    "new_name_status",
    "code_verification_status",
    "status",
    "platform_type",
    "is_pin_enabled",
    "account_mode",
    "quality_rating",
    "messaging_limit_tier",
  ].join(",");

  await get(`https://graph.facebook.com/v21.0/${id}?fields=${fields}`);
  await get(
    `https://graph.facebook.com/v21.0/${waba}?fields=id,name,account_review_status,business_verification_status`,
  );
  await get(
    `https://graph.facebook.com/v21.0/${waba}/phone_numbers?fields=id,display_phone_number,verified_name,code_verification_status,status,name_status,new_display_name,new_name_status`,
  );
}

main().catch(console.error);
