# Mercado Libre (Flex) — módulo Tukit

Integración inbound: webhooks → inbox → sync de estados en `Envio`. Outbound (POST shipment) = Fase 3.

## Archivos clave

| Archivo | Rol |
|---------|-----|
| `inbox.ts` | Recepción cruda, dedupe, barredor, `processMercadolibreWebhookInbox` |
| `ingest.ts` | Routing por tópico (`orders_v2`, `shipments`, `flex-handshakes`) |
| `state-sync.ts` | Orden temporal, terminales, idempotencia por efecto, alertas status no mapeado |
| `alerts.ts` | Mensajes y filtros de alerta operativa ML |

## Tests

### Unitarios (siempre en `npm test`)

```bash
npm test -- src/lib/mercadolibre/__tests__/state-sync.test.ts
```

Solo helpers puros. **No** simulan cadenas de eventos.

### Integración Postgres (obligatorio antes de merge; CI en Actions)

**No uses `DATABASE_URL` de staging/Muff.** Usá base dedicada:

#### Opción A — Neon branch `integration-test` (recomendado en Windows)

1. Neon Console → Create branch `integration-test` (vacío o desde main).
2. Copiar connection string del branch.
3. En `.env` local (no commitear):

```env
INTEGRATION_DATABASE_URL="postgresql://...@ep-xxx.neon.tech/neondb?sslmode=require"
# Opcional: bloqueo explícito de staging Muff
STAGING_DATABASE_URL="postgresql://...@ep-shiny-hall-....neon.tech/neondb?..."
```

4. Migrar y correr:

```powershell
$env:INTEGRATION_DATABASE_URL="postgresql://..."
npx prisma migrate deploy
npm run test:integration:ml
```

#### Opción B — Docker local

```powershell
docker run -d --name reparto-test-db -e POSTGRES_PASSWORD=test -e POSTGRES_DB=reparto_test -p 5433:5432 postgres:16-alpine
$env:INTEGRATION_DATABASE_URL="postgresql://postgres:test@localhost:5433/reparto_test"
npx prisma migrate deploy
npm run test:integration:ml
```

#### Scripts

```bash
npm run test:integration:ml   # setea ML_PG_INTEGRATION=1 + falla si falta INTEGRATION_DATABASE_URL
npm run test:integration:tn
npm run test:integration      # ambas
npm run test:ci               # unit + integración
```

Si el gate no está configurado, **falla con error** (no skip silencioso).

### Regla de tests

Un test **no reimplementa** la lógica que verifica. Cadenas de eventos → processor real + asserts en DB (`postgres-state-sync.test.ts`).

## Qué borran los tests de integración

Solo datos creados con prefijo `ml-state-*` / `tn-preflight-*` en el `afterAll` (por `clienteId` / `integracionId` / `logisticaId` del test). **No hay truncate global.** Si corrés contra staging sin guard, podés dejar basura o peor — por eso el guard bloquea `neondb` Neon sin branch de test.

## Variables app

- `MERCADOLIBRE_FLEX_ENABLED=true`
- `MERCADOLIBRE_APP_ID`, `MERCADOLIBRE_APP_SECRET`
- `MERCADOLIBRE_WEBHOOK_URL` (opcional)

## Admin

- Actividad / inbox: `/admin/integraciones/mercadolibre/[integracionId]`
- Status no mapeado: sección en esa página + badge **ML revisar** en tablero envíos
