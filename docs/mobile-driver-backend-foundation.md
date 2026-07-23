# Mobile driver backend foundation

This phase adds a versioned mobile API without replacing Auth.js, Server Actions,
legacy route fields, or existing web endpoints.

## Compatibility model

- `Envio.rutaId`, `Envio.orden`, and `Envio.estado` remain the web source of truth.
- The `Ruta.estado` default remains `EN_CURSO` so existing web writes do not change.
- For the mobile API, an `EN_CURSO` route is considered actually started only when
  `startedAt` is not null. A legacy `EN_CURSO` route with `startedAt = NULL` is
  returned as `PLANIFICADA` by the mobile API.
- `RutaParada` is materialized lazily by mobile mutations. No historical rows are
  backfilled by this migration.
- Starting a route through the mobile API mirrors `ASIGNADO -> EN_CAMINO` into the
  legacy shipment fields and timeline so the web continues to observe the route.

## API

All endpoints are under `/api/mobile/v1` and return `Cache-Control: no-store`.
Except for session creation, they require `Authorization: Bearer <token>`.

- `POST /api/mobile/v1/auth/session`
- `GET /api/mobile/v1/auth/session`
- `DELETE /api/mobile/v1/auth/session`
- `GET /api/mobile/v1/driver-day?date=YYYY-MM-DD`
- `POST /api/mobile/v1/routes/:id/start`
- `POST /api/mobile/v1/routes/:id/finish`

Route mutations require:

```json
{
  "expectedVersion": 0,
  "clientMutationId": "device-generated-unique-id",
  "occurredAt": "2026-07-22T15:00:00.000Z"
}
```

`clientMutationId` is unique per driver. Reusing it for another route or command
returns an idempotency conflict. `version` provides optimistic concurrency, while
the database partial unique index prevents two actually-started routes per driver.

## Mobile sessions

Mobile login validates the same `User.password` bcrypt hash and the same active
driver/logistics conditions as the web login. It creates an independent opaque
bearer token. Only its SHA-256 hash is stored in `MobileSession`; the plaintext
token is returned once and must later be stored by the native app in secure storage.

Auth.js cookies and web sessions are not changed.

## Delivery evidence encryption

No evidence endpoint or photo upload is included in this phase. The model and
AES-256-GCM helper are prepared for a later delivery command.

The server will receive the DNI over TLS, validate 7-8 numeric digits, encrypt it
before Prisma persistence, and store only the last four digits separately. AES-GCM
associated data binds the ciphertext to `logisticaId`, `evidenceId`, and `eventId`.

Required variables for environments that enable evidence creation:

```text
DELIVERY_EVIDENCE_ACTIVE_KEY_VERSION=V1
DELIVERY_EVIDENCE_KEY_V1=<base64-encoded 32-byte key>
```

Additional versions use the same naming pattern, for example
`DELIVERY_EVIDENCE_KEY_V2`. Keep old versions available until all live evidence
has expired or been re-encrypted. Staging and production must use unrelated keys.
Do not commit, print, generate, or expose these values through client-side env vars.

The helper deliberately returns only generic configuration errors and never places
the DNI in errors, logs, URLs, analytics, push messages, or automatic exports.
`prepareDeliveryEvidence` builds the persistence payload with the mandatory receiver,
encrypted DNI, location, user/device attribution, and the default 180-day expiry.
The database check constraint rejects an active evidence row missing those fields.

## Private photos and retention

`photoStorageKey` is designed for a private object key, not a public or signed URL.
The future read endpoint must generate a short-lived signed URL and write a
`SensitiveDataAccessLog` entry. Upload and reveal endpoints are intentionally out
of scope for this phase.

The schema supports `expiresAt`, `deletedAt`, and `deletionReason`. The 180-day
purge job is not implemented yet. When added, it must delete the private object and
null all DNI, recipient, comment, photo, and evidence-location fields while keeping
only the existence/deletion audit record.

Operational conflict snapshots must contain state and identifiers only. The domain
service rejects DNI, receiver-name, and photo payload keys; evidence remains linked
through its dedicated encrypted record instead of being copied into command JSON.

## Migration and rollback

Forward migration:

`prisma/migrations/20260722190000_mobile_driver_backend_foundation/migration.sql`

It is additive and performs no update/backfill of legacy rows. It must be reviewed
and deployed separately; this phase does not execute it against any database.

`down.sql` documents a manual rollback. Prisma does not execute down migrations.
Rollback is destructive for the new mobile tables and requires that no route still
uses `PLANIFICADA` before recreating the legacy PostgreSQL enum.
