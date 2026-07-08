# Reparto

MVP logística última milla — carga manual/CSV, rutas, app chofer, tracking público.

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

## Scripts

| Comando | Uso |
|---------|-----|
| `npm run dev` | Desarrollo |
| `npm run build` | Build producción |
| `npm run db:migrate` | Migraciones (dev) |
| `npm run db:deploy` | Migraciones (prod) |
| `npm run db:seed` | Datos demo |
| `npm run db:geocode` | Geocodificar envíos sin coords |

## Deploy en Vercel

Guía paso a paso: **[DEPLOY.md](./DEPLOY.md)**

Resumen:

1. Push repo a GitHub
2. Import en [vercel.com/new](https://vercel.com/new)
3. Variables de entorno (Production + Preview):

| Variable | Valor |
|----------|-------|
| `DATABASE_URL` | Connection string Neon |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_URL` | `https://tu-app.vercel.app` |
| `BLOB_READ_WRITE_TOKEN` | Desde Vercel Blob store |

4. Después del primer deploy, migrar DB:

```bash
npx vercel env pull .env.production
npm run db:deploy
```

5. (Opcional) Cambiar passwords demo en prod — no uses `admin123` en producción.

## Rutas

- `/login` — acceso
- `/admin/*` — panel operador
- `/chofer` — app chofer (mobile-first)
- `/seguimiento/[codigo]` — tracking público
