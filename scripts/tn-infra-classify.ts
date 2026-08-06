/**
 * Read-only: clasifica Neon + busca residuos tn-preflight-*.
 * No imprime secretos ni PII.
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

function sanitizeHost(urlStr: string) {
  try {
    const u = new URL(urlStr);
    const host = u.hostname;
    const db = u.pathname.replace(/^\//, "").split("?")[0] || "";
    const region =
      host.match(/\.([a-z]{2}-[a-z]+-\d)\./)?.[1] ??
      (host.includes("sa-east-1") ? "sa-east-1" : "unknown");
    const pooled = host.includes("-pooler.") || host.includes("pooler");
    const neon = host.endsWith(".neon.tech") || host.includes(".neon.");
    const branchHint = host.split(".")[0]?.replace(/-pooler$/, "") ?? "";
    return { host_sanitized: host.replace(/ep-[a-z0-9-]+/, "ep-***"), db, region, pooled, neon, branch_label: branchHint.slice(0, 24) };
  } catch {
    return null;
  }
}

async function main() {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    console.log(JSON.stringify({ error: "DATABASE_URL_UNSET" }));
    process.exit(1);
  }

  const meta = sanitizeHost(raw);
  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseUrl(raw),
  });
  const prisma = new PrismaClient({ adapter });

  const [
    logisticas,
    clientes,
    envios,
    users,
    integraciones,
    oldestEnvio,
    newestEnvio,
    residueLogs,
    residueCli,
    residueInt,
    residueEnv,
    residueWh,
  ] = await Promise.all([
    prisma.logistica.count(),
    prisma.cliente.count(),
    prisma.envio.count(),
    prisma.user.count(),
    prisma.integracion.count(),
    prisma.envio.findFirst({
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.envio.findFirst({
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.logistica.count({
      where: { OR: [{ nombre: { startsWith: "tn-preflight-" } }, { slug: { startsWith: "tn-preflight-" } }] },
    }),
    prisma.cliente.count({
      where: { nombre: { startsWith: "tn-preflight-" } },
    }),
    prisma.integracion.count({
      where: {
        OR: [
          { storeId: { startsWith: "tn-preflight-" } },
          { storeName: "Preflight TN" },
        ],
      },
    }),
    prisma.envio.count({
      where: {
        OR: [
          { destinatario: "Test TN" },
          { destinatario: { in: ["Dup", "Dup2"] } },
          { integracion: { storeId: { startsWith: "tn-preflight-" } } },
        ],
      },
    }),
    prisma.integracionWebhookEvent.count({
      where: {
        OR: [
          { storeId: { startsWith: "tn-preflight-" } },
          { integracion: { storeId: { startsWith: "tn-preflight-" } } },
        ],
      },
    }),
  ]);

  const residueDetails = await prisma.logistica.findMany({
    where: {
      OR: [
        { nombre: { startsWith: "tn-preflight-" } },
        { slug: { startsWith: "tn-preflight-" } },
      ],
    },
    select: {
      id: true,
      slug: true,
      nombre: true,
      createdAt: true,
      _count: { select: { clientes: true } },
    },
  });

  const authUrl = process.env.AUTH_URL?.trim() ?? "";
  let authHost = "";
  let authClass = "unset";
  try {
    if (authUrl) {
      authHost = new URL(authUrl).hostname;
      authClass =
        authHost === "localhost" || authHost === "127.0.0.1"
          ? "localhost"
          : "public_or_remote";
    }
  } catch {
    authClass = "invalid";
  }

  const classification = (() => {
    if (!meta?.neon) return "indeterminate_non_neon";
    if (authClass === "localhost" && logisticas > 0 && envios > 50) {
      return "shared_or_prod_candidate_with_local_auth";
    }
    if (logisticas <= 2 && envios < 20 && users < 10) return "likely_empty_or_test";
    if (envios > 100 || clientsLikelyReal(clientes, envios)) {
      return "production_or_shared_candidate";
    }
    return "indeterminate";
  })();

  function clientsLikelyReal(c: number, e: number) {
    return c >= 3 && e >= 30;
  }

  console.log(
    JSON.stringify(
      {
        db: meta,
        auth: { host: authHost || null, class: authClass },
        counts: {
          logisticas,
          clientes,
          envios,
          users,
          integraciones,
        },
        envio_span: {
          oldest: oldestEnvio?.createdAt?.toISOString() ?? null,
          newest: newestEnvio?.createdAt?.toISOString() ?? null,
        },
        classification,
        residues: {
          logisticas: residueLogs,
          clientes: residueCli,
          integraciones: residueInt,
          envios: residueEnv,
          webhook_events: residueWh,
          logistica_ids: residueDetails.map((r) => ({
            id: r.id,
            slug: r.slug,
            nombre: r.nombre,
            clientes: r._count.clientes,
            createdAt: r.createdAt.toISOString(),
          })),
        },
        env_flags: {
          CRON_SECRET: process.env.CRON_SECRET?.trim() ? "SET" : "UNSET",
          TIENDANUBE_APP_ID: process.env.TIENDANUBE_APP_ID?.trim()
            ? "SET"
            : "UNSET",
          TIENDANUBE_APP_SECRET: process.env.TIENDANUBE_APP_SECRET?.trim()
            ? "SET"
            : "UNSET",
          TIENDANUBE_USER_AGENT: process.env.TIENDANUBE_USER_AGENT?.trim()
            ? "SET"
            : "UNSET",
          MERCADOLIBRE_FLEX_ENABLED:
            process.env.MERCADOLIBRE_FLEX_ENABLED === undefined
              ? "UNSET"
              : process.env.MERCADOLIBRE_FLEX_ENABLED === "true"
                ? "true"
                : process.env.MERCADOLIBRE_FLEX_ENABLED === "false"
                  ? "false"
                  : "INVALID",
          AUTH_URL: authClass === "unset" ? "UNSET" : "SET",
        },
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(String(e).slice(0, 200));
  process.exit(1);
});
