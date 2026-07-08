# UX Audit Reparto — UI Pro Max (2026-07-02)

## Generado

- `MASTER.md` — logistics/delivery, checklist 10 puntos
- `pages/admin.md` — operations dashboard
- `pages/chofer.md` — mobile field worker

## Hallazgos (antes)

| Prioridad | Issue | Dónde |
|-----------|-------|-------|
| CRITICAL | Touch &lt;44px en collapse/icon-xs chofer | parada-card |
| CRITICAL | Sin `touch-action: manipulation` | global |
| HIGH | Sin `prefers-reduced-motion` | global |
| HIGH | Links/tables sin cursor consistente | admin tables |
| MEDIUM | Menu mobile 36px | admin-mobile-nav |
| MEDIUM | Teléfono destinatario no clickeable | parada-card |
| LOW | Sin skip link teclado | admin layout |

## Fixes aplicados

- [x] globals.css: motion-safe, touch-action, utilities interactivas
- [x] parada-card: targets 44px+, tel:`link`, nav links polish
- [x] admin-mobile-nav: botón 44px
- [x] admin layout: skip to content
- [x] envios-table: hover row + cursor
- [x] Cursor rule + brand overrides

## Pendiente (backlog skill)

- [ ] Dark mode admin (skill sugiere ops dark — evaluar)
- [ ] Tabular nums en KPIs (ya parcial)
- [ ] Pull-to-refresh explícito off en chofer (overscroll)
- [ ] Fira Sans solo si querés look más "data dashboard"
