/**
 * Replay webhooks ML capturados en inbox (staging/local).
 *
 * Uso:
 *   npx tsx scripts/mercadolibre-webhook-replay.ts <eventId> [eventId2 ...]
 *   npx tsx scripts/mercadolibre-webhook-replay.ts --integracion <id> --limit 5
 */
import { config } from "dotenv";
import { resolve } from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";
import { replayMercadolibreWebhookSequence } from "../src/lib/mercadolibre/inbox";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  }),
});

async function main() {
  const args = process.argv.slice(2);
  let eventIds: string[] = [];

  const integracionIdx = args.indexOf("--integracion");
  const limitIdx = args.indexOf("--limit");

  if (integracionIdx >= 0) {
    const integracionId = args[integracionIdx + 1];
    const limit = limitIdx >= 0 ? Number(args[limitIdx + 1] ?? 5) : 5;
    if (!integracionId) {
      console.error("Falta id después de --integracion");
      process.exit(1);
    }
    const rows = await prisma.mercadolibreWebhookInbox.findMany({
      where: { integracionId, receptionDuplicate: false },
      orderBy: { receivedAt: "asc" },
      take: limit,
      select: { id: true, topic: true, receivedAt: true },
    });
    eventIds = rows.map((r) => r.id);
    console.log(
      `Replay ${eventIds.length} evento(s) de integración ${integracionId}`,
    );
  } else {
    eventIds = args.filter((a) => !a.startsWith("--"));
  }

  if (eventIds.length === 0) {
    console.error(
      "Pasá eventIds o --integracion <id> [--limit N]",
    );
    process.exit(1);
  }

  const results = await replayMercadolibreWebhookSequence(eventIds);
  console.log(JSON.stringify(results, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
