# Deploy Reparto en Vercel

## CLI rápido (`vercel --prod`)

```bash
vercel link --yes                    # primera vez
npm run db:deploy                    # migraciones contra Neon prod
vercel --prod                        # deploy producción
```

Env vars en Vercel (una vez): `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `BLOB_READ_WRITE_TOKEN`

**Prod:** https://reparto-three.vercel.app

---

## 1. Neon (PostgreSQL)

1. [console.neon.tech](https://console.neon.tech) → proyecto existente o nuevo
2. Copiá **Connection string** (pooled OK)
3. Si tiene `sslmode=require`, la app agrega `uselibpqcompat=true` automáticamente

## 2. GitHub

```bash
cd reparto
git add .
git commit -m "Preparar deploy Vercel"
git remote add origin https://github.com/TU_USER/reparto.git
git push -u origin main
```

## 3. Vercel — importar proyecto

1. [vercel.com/new](https://vercel.com/new) → Import Git repo
2. Framework: **Next.js** (auto-detectado)
3. Root: `./`
4. Build: `prisma generate && next build` (ya en `vercel.json`)

## 4. Variables de entorno

En **Settings → Environment Variables**, agregar para **Production** y **Preview**:

| Variable | Cómo obtenerla |
|----------|------------------|
| `DATABASE_URL` | Neon connection string |
| `AUTH_SECRET` | PowerShell: `[Convert]::ToBase64String((1..32 \| ForEach-Object { Get-Random -Maximum 256 }))` |
| `AUTH_URL` | `https://TU-PROYECTO.vercel.app` (URL final del deploy) |
| `BLOB_READ_WRITE_TOKEN` | Ver paso 5 |

**Importante:** después del primer deploy, actualizá `AUTH_URL` con la URL real si usaste placeholder.

## 5. Vercel Blob (fotos chofer)

1. Vercel Dashboard → tu proyecto → **Storage**
2. **Create Database → Blob**
3. Conectar al proyecto → copia `BLOB_READ_WRITE_TOKEN` a env vars
4. Redeploy si hiciste deploy antes de crear Blob

Sin este token, chofer ve error al subir foto de entrega.

## 6. Migraciones en producción

Desde tu máquina (con Neon URL de prod):

```bash
# Opción A: env local apuntando a prod (cuidado)
DATABASE_URL="postgresql://..." npm run db:deploy

# Opción B: pull env de Vercel
npx vercel login
npx vercel link
npx vercel env pull .env.production
# Cargar vars y correr:
npm run db:deploy
npm run db:seed   # solo primera vez / demo
```

`db:deploy` usa `prisma migrate deploy` — no crea migraciones nuevas, solo aplica las existentes.

## 7. Verificar

- [ ] `https://tu-app.vercel.app/login` carga
- [ ] Login admin funciona
- [ ] Crear envío + ver mapa
- [ ] Crear ruta + login chofer + **Salir a ruta**
- [ ] Marcar entregado con foto (Blob)

## 8. Seguridad prod

- [ ] **No correr seed demo en prod** (`SEED_DEMO` sin definir o `false`)
- [ ] Cambiar passwords: `npx tsx scripts/set-admin-password.ts admin@reparto.local TuClaveSegura`
- [ ] No commitear `.env`
- [ ] `AUTH_SECRET` único por entorno

## 9. Email (Brevo)

1. [brevo.com](https://www.brevo.com) → cuenta free
2. **Senders** → verificar dominio o email remitente
3. **SMTP & API** → crear API key
4. Variables Vercel:

| Variable | Valor |
|----------|-------|
| `BREVO_API_KEY` | API key Brevo |
| `EMAIL_FROM` | Email verificado |
| `EMAIL_FROM_NAME` | `Reparto` |
| `EMAIL_TEST_TO` | (opcional) email para botón test dashboard |

5. Dashboard admin → **Test email** para probar template

Templates WhatsApp prod: ver [docs/whatsapp-templates.md](./docs/whatsapp-templates.md)

## Región

`vercel.json` usa `gru1` (São Paulo) — más cerca de Argentina. Cambiá en `vercel.json` si preferís otra región.
