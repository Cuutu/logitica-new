# tukit.app

Operación logística — carga manual/CSV, rutas, app chofer, tracking público.

## Stack

- Next.js 16 + TypeScript + Tailwind + shadcn/ui
- Prisma 7 + PostgreSQL (Neon)
- NextAuth v5 (Credentials, `ADMIN` / `CHOFER`)
- OpenStreetMap + Leaflet (mapas y geocoding, gratis)
- Vercel Blob (fotos entrega)

## Setup local

```bash
npm install
cp .env.example .env   # completar DATABASE_URL, AUTH_SECRET, BLOB_READ_WRITE_TOKEN
npm run db:migrate
npm run db:seed
npm run dev
```

### Usuarios demo

| Rol         | Email                      | Password   |
|-------------|----------------------------|------------|
| Superadmin  | superadmin@reparto.local   | super123   |
| Admin       | admin@reparto.local        | admin123   |
| Admin Sur   | admin2@reparto.local       | admin123   |
| Supervisor  | supervisor@reparto.local   | super123   |
| Chofer      | chofer@reparto.local       | chofer123  |
| Cliente     | cliente@reparto.local      | cliente123 |

## Modo simulación de ubicación

La app chofer usa la **ubicación del pedido** (`Envio.lat/lng`) en vez del GPS al marcar entrega / "no pude entregar". Si el pedido no tiene coords usa `NEXT_PUBLIC_SIMULATED_LAT/LNG` o el centro default (Obelisco). El tracker en vivo manda pings con esa posición. Lógica: `src/lib/location.ts`.

Mientras está activo:
- Franja amarilla **"UBICACIÓN SIMULADA — ENTORNO DE PRUEBA"** en todas las pantallas de `/chofer`.
- Cada entrega/incidencia queda en `AuditLog` con `accion = ENTREGA_UBICACION_SIMULADA` (pedido, usuario, chofer, coords, hora) y en los logs de Vercel como `[ubicacion-simulada]`. Lo decide el server, no el celular.
- **No** se sincroniza con Tiendanube ni se avisa al destinatario.

### Activar

**Local (`npm run dev`):** activo por defecto. Para usar GPS real: `NEXT_PUBLIC_LOCATION_SIMULATION=false` en `.env`.

**Vercel (Production / Preview):** las tres variables son obligatorias (si falta una, queda apagado):

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_LOCATION_SIMULATION` | `true` |
| `NEXT_PUBLIC_ALLOW_PROD_SIMULATION` | `true` |
| `NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL` | `AAAA-MM-DD` — último día, hora AR. Después se apaga solo |

Opcionales: `NEXT_PUBLIC_SIMULATED_LAT`, `NEXT_PUBLIC_SIMULATED_LNG`, `NEXT_PUBLIC_SIMULATED_ACCURACY` (default 5 m).

Son `NEXT_PUBLIC_*`: quedan fijas en el build → después de cambiarlas hay que **redeployar** (Deployments → Redeploy, sin cache de build).

### Verificar que está activo

Abrí `/chofer`: tiene que verse la franja amarilla con la fecha de vencimiento. Marcá una entrega de prueba y buscá el registro:

```sql
select "createdAt", "entidadId", detalle from "AuditLog"
where accion = 'ENTREGA_UBICACION_SIMULADA' order by "createdAt" desc;
```

### Desactivar

En Vercel: borrar las tres variables (o `NEXT_PUBLIC_LOCATION_SIMULATION=false`) y redeployar. Si nadie lo hace, se apaga solo al pasar `NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL` (la variable queda, pero sin efecto).

### Checklist antes de abrir a usuarios reales

- [ ] En Vercel → Production, `NEXT_PUBLIC_LOCATION_SIMULATION` borrada o en `false`, y `NEXT_PUBLIC_ALLOW_PROD_SIMULATION` borrada.
- [ ] Redeploy hecho después del cambio.
- [ ] En `/chofer` en producción **no** aparece la franja amarilla.
- [ ] Marcar una entrega de prueba pide permiso de ubicación al navegador (GPS real).
- [ ] `npm test` pasa (incluye `src/lib/__tests__/location.test.ts`).
- [ ] Datos de prueba limpiados: envíos de la consulta de `AuditLog` de arriba (y sus `EventoEnvio`), rutas y choferes de prueba.

## CI

GitHub Actions (`.github/workflows/test.yml`, job **`ci`**) corre en cada push a cualquier rama y en cada PR hacia `master`:

| Paso | Comando | ¿Bloquea? |
|---|---|---|
| Lint | `npm run lint` | No (hay errores previos; ver nota en el YAML) |
| Typecheck | `npm run typecheck` | Sí |
| Unitarios | `npm test` | Sí (incluye `location.test.ts` y `entrega-simulada.test.ts`) |
| Integración Postgres (ML + Tiendanube) | `npm run test:integration` | Sí — usa un Postgres de servicio en el runner |

El job corre con `TZ=America/Argentina/Buenos_Aires`, igual que las máquinas de desarrollo: algunos tests arman fechas en hora local.

### Correrlo local

```bash
npm run ci          # typecheck + unitarios (lo mismo que bloquea en CI, salvo integración)
npm run lint        # aparte, mientras no esté en cero
```

Integración local: necesita una base de test, nunca la de staging/producción. Ver `src/lib/mercadolibre/README.md` (Docker o branch de Neon + `INTEGRATION_DATABASE_URL`), después `npm run test:integration`.

### Bloquear el merge si CI falla

El YAML no puede bloquear merges; se configura en GitHub:

1. Repo → **Settings → Branches → Add branch protection rule** (o *Rulesets*), patrón `master`.
2. Activar **Require a pull request before merging** y **Require status checks to pass before merging**.
3. En el buscador de checks elegir **`ci`** (aparece después de que el workflow corrió al menos una vez).
4. Opcional: **Require branches to be up to date before merging**.

**Vercel:** el deploy a Production sale de cada push a `master` y no espera a este workflow. Con la regla de arriba, a `master` solo entra código con CI verde, que es el objetivo mínimo. Si además querés que Vercel no deploye sin CI, hay que configurar *Ignored Build Step* o *Deployment Checks* en Vercel.

**Ojo:** el test "no hay simulación en Vercel Production sin `NEXT_PUBLIC_ALLOW_PROD_SIMULATION`" mira las variables del entorno donde corre. En GitHub Actions no están las variables de Vercel, así que ahí siempre pasa: no detecta una mala configuración en Vercel. Esa protección la da el propio código (`src/lib/location.ts` exige las tres variables y la fecha de vencimiento).

## Scripts

| Comando | Uso |
|---------|-----|
| `npm run dev` | Desarrollo |
| `npm run build` | Build producción |
| `npm run db:migrate` | Migraciones (dev) |
| `npm run db:deploy` | Migraciones (prod) |
| `npm run db:seed` | Datos demo |
| `npm run db:geocode` | Geocodificar envíos sin coords |
| `npm run ci` | Typecheck + tests unitarios (como CI) |

## Deploy en Vercel

Guía paso a paso: **[DEPLOY.md](./DEPLOY.md)**

**Prod:** https://tukit.app

## Rutas

- `/` — landing
- `/login` — acceso
- `/admin/*` — panel operador
- `/chofer` — app chofer (mobile-first)
- `/seguimiento/[codigo]` — tracking público
