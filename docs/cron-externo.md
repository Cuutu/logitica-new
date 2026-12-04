# Crons externos (plan Hobby de Vercel)

El plan Hobby de Vercel solo permite crons **diarios**. Por eso `vercel.json`
deja los 4 crons una vez por día (10:00 UTC, como respaldo) y la frecuencia real
la da un servicio externo gratis (por ejemplo [cron-job.org](https://cron-job.org)).

Si se pasa a Vercel Pro, se pueden volver a poner las frecuencias de abajo en
`vercel.json` y borrar los jobs externos.

## Jobs

| Endpoint | Frecuencia | Qué hace |
|---|---|---|
| `https://www.tukit.app/api/cron/mercadolibre` | cada 5 min | Procesa la cola de webhooks de Mercado Libre |
| `https://www.tukit.app/api/cron/tiendanube` | cada 10 min | Procesa webhooks de Tiendanube y reintentos |
| `https://www.tukit.app/api/cron/ventana-chofer` | cada 15 min | Alertas de ventana horaria al chofer |
| `https://www.tukit.app/api/cron/onboarding` | cada hora | Reconcilia el onboarding de las logísticas |

Todos son `GET` y exigen el header:

```
Authorization: Bearer <CRON_SECRET>
```

Sin ese header responden `401`. Si `CRON_SECRET` no está configurado en Vercel,
responden `500` (`cron_misconfigured`).

## Configurar `CRON_SECRET`

En Vercel la variable está marcada como *Sensitive*, así que no se puede leer.
Para usarla afuera hay que ponerle un valor nuevo:

1. Generar un secreto (PowerShell):
   ```powershell
   -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
   ```
2. Vercel → Settings → Environment Variables → `CRON_SECRET` → editar
   (Production) con ese valor.
3. Redeploy (las variables nuevas solo se aplican en un deploy nuevo).

## Configurar cron-job.org

Por cada endpoint de la tabla:

1. **Create cronjob** → URL del endpoint.
2. **Execution schedule** → "Every N minutes" con la frecuencia de la tabla.
3. **Advanced** → **Headers** → agregar `Authorization` con valor
   `Bearer <CRON_SECRET>`.
4. **Request method**: `GET`.
5. Guardar y usar **Test run**: tiene que devolver `200` con `{"ok":true,...}`.

Conviene activar las notificaciones por mail de fallos en cron-job.org.

## Verificar

En los logs de Vercel tienen que aparecer llamadas a `/api/cron/*` con la
frecuencia configurada y sin `401`.
