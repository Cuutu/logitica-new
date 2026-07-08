# Backlog Reparto — puntos futuros

Guardado 2026-07-04. Prioridad chofer app (punto 2) en curso/completado por separado.

---

## 1. Piloto con 1 cliente real

**Objetivo:** validar flujo operativo sin integraciones complejas.

- Carga manual / CSV / captura IA
- O Tiendanube si el cliente tiene tienda
- Ruta → chofer → entrega → tracking público `/seguimiento/[codigo]`
- Un día de reparto real > horas de test en sandbox

**Checklist piloto:**

- [ ] 1 cliente marca en Reparto
- [ ] 1 chofer con PWA instalada
- [ ] 10–30 envíos reales en un día
- [ ] Debrief: qué falló en calle

---

## 3. Notificaciones al cliente final

**Objetivo:** wow factor para vender Reparto.

- WhatsApp Cloud API — templates Meta aprobados (`EN_CAMINO`, `ENTREGADO`, `FALLIDO`)
- Brevo — remitente verificado, `EMAIL_FROM` prod
- Probar flujo: asignación → EN_CAMINO (link tracking) → ENTREGADO

**Vars:** `WHATSAPP_`*, `BREVO_API_KEY`, `EMAIL_FROM`

---



## 4. Portal cliente (`/cliente`) — ✅ hecho 2026-07-04

**Objetivo:** marcas cargan solas sin depender del admin.

- [x] Invitar usuario portal por cliente (admin `PortalAccessSheet`)
- [x] Ver envíos + historial + liquidación (detalle `/cliente/facturacion/[id]`)
- [x] Carga CSV / captura desde portal
- [x] Notificaciones email marca (creado, en camino, entregado, fallido)
- [x] Integraciones TN/ML desde portal + OAuth `returnTo`
- [x] Export CSV scoped (`/api/cliente/envios/export`)
- [x] Cuenta: cambio password + info notificaciones
- [x] Nav con active state, dashboard CTAs, cards móvil envíos

**Login test:** `cliente@reparto.local` / `cliente123`

---



## 5. Tiendanube end-to-end real — ✅ listo código 2026-07-04

**Objetivo:** validar integración e-commerce principal (más simple que ML).

### Setup Partners (una vez)

- [x] App en partners.tiendanube.com
- [x] Permisos: `read_orders`, `write_orders`, `read_fulfillment_orders`, `write_fulfillment_orders`
- [x] Redirect = `{AUTH_URL}/api/integraciones/tiendanube/callback`
- [x] LGPD en pestaña Privacidad (URLs en admin/integraciones)
- [x] Vars Vercel: `TIENDANUBE_APP_ID`, `TIENDANUBE_APP_SECRET`, `TIENDANUBE_USER_AGENT`



### Probar con tienda real

- [ ] Admin o portal cliente → Conectar TN (OAuth)
- [x] Botón **Diagnóstico** en integraciones (webhooks + pedidos 7d)
- [ ] O CLI: `npx tsx scripts/tiendanube-smoke.ts`
- [ ] Pedido pagado con envío propio (no Correo/retiro) → envío PENDIENTE en admin
- [x] Asignar ruta → chofer entrega → TN marcado entregado + tracking `/seguimiento/[codigo]`
- [ ] Si sync falla: botón **Sync TN** en detalle envío (admin)



### Filtros automáticos

- Solo `order/paid` crea envío
- Omite retiro en tienda y carriers externos (config `TIENDANUBE_SKIP_CARRIERS`)
- `TIENDANUBE_IMPORT_ALL_SHIPPING=true` desactiva filtro carrier (debug)

---



## 6. Dejar para después


| Tema                              | Motivo                                |
| --------------------------------- | ------------------------------------- |
| Mercado Libre Flex test           | Sin cliente que lo pida; código listo |
| README desactualizado             | No mueve negocio                      |
| Dark mode admin                   | ✅ hecho 2026-07-04                   |
| OSRM self-host                    | Solo con muchas rutas/día             |
| Detalle historial chofer por ruta | Baja prioridad                        |
| Settings reactivar push           | ✅ `/chofer/ajustes` 2026-07-04       |


---



## Mercado Libre (parked)

- Webhook: `https://reparto-three.vercel.app/api/webhooks/mercadolibre`
- Retomar cuando un vendedor Flex real quiera conectar
- Vars: `MERCADOLIBRE_APP_ID`, `MERCADOLIBRE_APP_SECRET`

