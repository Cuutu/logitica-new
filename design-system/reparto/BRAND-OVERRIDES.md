# Reparto — Brand Overrides (UI Pro Max)

El generator sugiere blue `#2563EB`. **Reparto ya tiene identidad teal.** Estas reglas pisan MASTER.md.

| Token skill | Reparto real | Uso |
|-------------|--------------|-----|
| `--color-primary` | `oklch(0.45 0.09 180)` teal | Nav, badges, progreso |
| `--color-accent` | `#EA580C` naranja | CTA chofer: entregar, salir a ruta |
| `--color-background` | warm off-white existente | App shell |
| Heading/body | Plus Jakarta Sans | layout.tsx |

## Patrón por superficie

- **Admin:** data-dense, KPI cards, tablas, mapa lateral — estilo "operations dashboard"
- **Chofer:** una parada a la vez, botones grandes, mínimo scroll, PWA thumb-zone

## Anti-patterns Reparto

- No purple/pink AI gradient
- No shrink botones chofer bajo 44px
- No hover-only actions (campo = tap)
- No quitar mapa ni en-vivo
