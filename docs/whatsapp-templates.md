# Templates WhatsApp — Meta Business

> **Costo:** los envíos están pausados por defecto.  
> Solo se manda si `WHATSAPP_ENABLED=true` en el entorno (local/Vercel).

Creá estos templates en **Meta Developers → WhatsApp → Message templates** (categoría **Utility**).

Idioma sugerido: **es_AR** (o `es` si AR no está disponible).

---

## 1. `envio_en_camino`

**Cuerpo:** (Meta exige texto **después** del último `{{n}}` — no puede terminar en variable)
```
Hola {{1}}, tu envío va en camino 🚚
Seguilo acá: {{2}} — tukit.app.
```

| Variable | Contenido |
|----------|-----------|
| {{1}} | Primer nombre destinatario |
| {{2}} | URL tracking `/seguimiento/{codigo}` |

---

## 1b. `envio_seguimiento` (reenvío desde landing)

Usado cuando el destinatario pide el link en tukit.app (“No tengo el código”).

**Cuerpo:**
```
Hola {{1}}, acá está el seguimiento de tu envío:
{{2}} — tukit.app.
```

| Variable | Contenido |
|----------|-----------|
| {{1}} | Primer nombre destinatario |
| {{2}} | URL tracking `/seguimiento/{codigo}` |

Si no está configurado, se reusa `envio_en_camino` (mismo `{{1}}` + `{{2}}`).

Env: `WHATSAPP_TEMPLATE_SEGUIMIENTO=envio_seguimiento`

---

## 2. `envio_entregado`

**Cuerpo:**
```
Hola {{1}}, tu envío fue entregado ✅
Gracias por confiar en nosotros.
```

| Variable | Contenido |
|----------|-----------|
| {{1}} | Primer nombre destinatario |

---

## 3. `envio_fallido`

**Cuerpo:**
```
Hola {{1}}, no pudimos entregar tu envío.
Motivo: {{2}}
Vamos a reprogramarlo.
```

| Variable | Contenido |
|----------|-----------|
| {{1}} | Primer nombre destinatario |
| {{2}} | Motivo del chofer (máx. 200 chars) |

---

## 0. `test_reparto` (prueba rápida, sin variables)

**Cuerpo:**
```
Hola, esto es una prueba de tukit. Si ves esto, la API funciona.
```

Sin `{{1}}` → aprueba más fácil. Usar en `.env.local` mientras no estén los de prod:

```env
WHATSAPP_TEST_TEMPLATE="test_reparto"
WHATSAPP_TEMPLATE_LANGUAGE="es_AR"
```

---

## Reglas Meta al crear plantillas

- Variables **no** al inicio del mensaje (poner texto antes del primer `{{1}}`)
- Variables **no** al final (poner texto después del último `{{n}}`, ej. `— tukit.app.`)
- Nombre plantilla: minúsculas, guiones bajos, sin espacios

---

## Variables de entorno (prod)

```env
WHATSAPP_TEMPLATE_EN_CAMINO=envio_en_camino
WHATSAPP_TEMPLATE_SEGUIMIENTO=envio_seguimiento
WHATSAPP_TEMPLATE_ENTREGADO=envio_entregado
WHATSAPP_TEMPLATE_FALLIDO=envio_fallido
WHATSAPP_TEMPLATE_LANGUAGE=es_AR
```

**Sandbox dev:** `WHATSAPP_TEST_TEMPLATE=hello_world` + `WHATSAPP_TEMPLATE_LANGUAGE=en_US`

---

## Checklist antes de prod

- [ ] WABA desbloqueada (no Restricted / locked)
- [ ] Número AR verificado en Meta
- [ ] Templates aprobados (24–48h)
- [ ] Token permanente (System User) en Vercel
- [ ] Quitar `WHATSAPP_TEST_TEMPLATE` en prod
