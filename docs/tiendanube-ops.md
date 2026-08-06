# Tiendanube — ops / preflight infraestructura

## Veredicto infra (última corrida)

Ver entrega del agente. Si Neon = productiva/compartida → **no conectar tienda** hasta staging separado.

---

## Preflight de infraestructura

### Antes del deploy

1. Confirmar DB staging/beta **separada** de Production (`tukit.app`).
2. Confirmar backup/restore point en Neon (manual en consola Neon).
3. Confirmar residuos `tn-preflight-*`:
   - Dry-run: `npx tsx scripts/tn-preflight-cleanup.ts`
   - Execute solo con confirmación: `npx tsx scripts/tn-preflight-cleanup.ts --execute`
4. Cargar variables (ver tabla abajo) en **Preview/Staging**, no solo Production.
5. Mantener ML desactivado: no setear `MERCADOLIBRE_FLEX_ENABLED` (o `false`).
6. `AUTH_URL` del deployment = HTTPS dominio público (nunca `localhost`).

### Después del deploy

1. `GET /api/cron/tiendanube` sin header → `401` (o `500` si falta `CRON_SECRET`).
2. Confirmar Vercel Cron dispara con Bearer (Vercel inyecta auth automáticamente cuando `CRON_SECRET` existe en el proyecto).
3. Confirmar deployment no usa `AUTH_URL=localhost`.
4. Callback OAuth: `{AUTH_URL}/api/integraciones/tiendanube/callback`.
5. Conectar **solo** tienda de prueba.
6. Primer webhook firmado visible en Admin → Integraciones → Actividad.

### Crear staging Neon (manual — no auto)

1. Neon Console → proyecto actual → **Create branch** (ej. `staging` desde main, o vacía).
2. Copiar connection string del branch staging.
3. Vercel proyecto `reparto` → Environment Variables:
   - `DATABASE_URL` → **Preview** (y opcional Development) = URL staging
   - Dejar Production apuntando a prod actual
   - `AUTH_URL` Preview = URL de preview o dominio staging (HTTPS)
   - `AUTH_SECRET` también en Preview
4. `npx prisma migrate deploy` **contra staging** (con `DATABASE_URL` staging en shell temporal).
5. Redeploy Preview.
6. Solo entonces: E2E tienda prueba contra Preview/staging.

### Variables (nombres exactos del código)

| Variable | Build/Runtime | Production (Vercel) | Preview | Local `.env` |
|---|---|---|---|---|
| `DATABASE_URL` | Runtime | SET | **UNSET** (gap) | SET (Neon remota) |
| `AUTH_URL` | Runtime | SET | **UNSET** (gap) | SET (`localhost`) |
| `AUTH_SECRET` | Runtime | SET | **UNSET** (gap) | SET |
| `TIENDANUBE_APP_ID` | Runtime | SET | SET | UNSET |
| `TIENDANUBE_APP_SECRET` | Runtime (OAuth+HMAC) | SET | SET | UNSET |
| `TIENDANUBE_USER_AGENT` | Runtime | SET | SET | UNSET |
| `CRON_SECRET` | Runtime | SET | SET | UNSET |
| `MERCADOLIBRE_FLEX_ENABLED` | Runtime | UNSET (=off) | UNSET | UNSET |
| `MERCADOLIBRE_APP_ID` | Runtime | SET | SET | — |
| `MERCADOLIBRE_APP_SECRET` | Runtime | SET | SET | — |

Generar `CRON_SECRET` (manual, no loguear):

```bash
openssl rand -hex 32
```

### Cron

- Path: `/api/cron/tiendanube`
- Schedule: `* * * * *` (`vercel.json`)
- Auth **solo**: `Authorization: Bearer ${CRON_SECRET}`
- Query `?secret=` **eliminado**
- Sin secret → `500` `{ error: "cron_misconfigured" }`
- Batch: 30 inbox + 20 outbound

### Partners Tiendanube (placeholders)

Dominio staging: `https://{STAGING_HOST}`

| Uso | URL |
|---|---|
| OAuth redirect | `https://{STAGING_HOST}/api/integraciones/tiendanube/callback` |
| Webhook por integración (auto al OAuth) | `https://{STAGING_HOST}/api/webhooks/tiendanube/{integracionId}` |
| Eventos auto-registrados | `order/paid`, `order/cancelled`, `app/uninstalled`, `app/suspended`, `app/resumed` |
| LGPD store/redact | `https://{STAGING_HOST}/api/webhooks/tiendanube/lgpd/store-redact` |
| LGPD customers/redact | `https://{STAGING_HOST}/api/webhooks/tiendanube/lgpd/customers-redact` |
| LGPD customers/data_request | `https://{STAGING_HOST}/api/webhooks/tiendanube/lgpd/customers-data-request` |
| Tracking público | `https://{STAGING_HOST}/seguimiento/{codigo}` |

Prod referencia: `https://www.tukit.app` (proyecto Vercel `reparto`).

### LGPD `customers/redact`

- Stub con HMAC + ack.
- **No** borra/anonimiza PII.
- **Bloqueante para producción abierta y revisión pública de la aplicación.**
- OK para beta privada con tienda controlada.

### Tests Postgres

Requiere `TN_PG_INTEGRATION=1`. Default: skip (no escribe Neon).

### E2E manual (8 casos)

| # | Caso | Esperado |
|---|---|---|
| 1 | Pedido pagado normal | 1× `PENDIENTE` |
| 2 | Webhook duplicado | Sigue 1 envío |
| 3 | Pickup | Ignorado + motivo |
| 4 | Carrier externo | Ignorado + motivo |
| 5 | Dirección inválida | `REQUIRES_ADDRESS_CORRECTION` |
| 6 | Cancel sin ruta | `CANCELADO` |
| 7 | Cancel en ruta | Alerta, no cancel silencioso |
| 8 | Entrega + fallo outbound | Chofer OK; retry cron / Sync TN |

### Checks

- Lint Tiendanube: verde
- Lint global: problemas preexistentes (repo); CI no exige lint verde (sin workflows)
- Build: debe quedar verde post-cambios
