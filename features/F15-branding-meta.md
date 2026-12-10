# F15 — Branding, meta y README

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 (README) / P2 (meta) | Principal | F01 (README: mejor después de F07) | 8 min | ronda global |

## Objetivo

1. Un **README en inglés** en el repo: los jurados de la ronda global (Supabase) miran el repo y no hablan español.
2. Que el link se vea bien al compartirlo y en la pestaña del navegador.

## Archivos

`README.md` (raíz del repo), `index.html`, `public/favicon.svg`.

## Tareas

1. **`README.md` en inglés** (P1). Corto y escaneable:
   - Título "Conquista — Rosario" y una frase: a real-time multiplayer territory game where Rosario Central and Newell's Old Boys fans fight for every city block.
   - Link a la app en producción y al modo TV (`?map=rosario&tv=1`).
   - Una captura del juego en el celular (si hay tiempo: `public/screenshot.png` sacada de la URL de producción).
   - **How to play:** press and hold a block next to your territory (0.6 s empty, 1 s rival); surround an area to take it; rival islands get 10 s to be rescued.
   - **How it uses Supabase:** Auth (anonymous sign-ins), Postgres (tables, RLS, `conquer` RPC that validates every move and computes enclosures with a recursive CTE), Realtime (Broadcast from the database with `realtime.send`, Presence for live players).
   - **Stack:** Vite + React + TypeScript, MapLibre GL, Vercel.
   - **Data and credits:** city blocks from the Municipalidad de Rosario open map service; base map tiles © Esri; club crests are trademarks of their clubs, used for this event demo only.
   - **Add a city:** una línea que remite a la sección 13 de `SPEC.md`.
   - "Built in 90 minutes at Supabase Builder Day Rosario (Dec 10)."
2. **Meta** (P2):
   - `<title>`: "Conquista — Rosario" (usá `APP_NAME`).
   - `public/favicon.svg`: una grilla de 2 × 2 con azul y rojo. Borrá el favicon de Vite.
   - Meta tags: `description`, `og:title`, `og:description`, `og:type=website`, `theme-color` oscuro, `viewport` con `width=device-width, initial-scale=1, viewport-fit=cover`.
   - `<html lang="es">` (cambia a `en` con el selector de idioma si es simple).

## Aceptación

- [ ] El README se ve bien en GitHub, en inglés, con el link a producción.
- [ ] La pestaña muestra el título y el favicon nuevos.
- [ ] `npm run build` pasa.

## Fuera de alcance

Imagen OG generada. Manifest de PWA.
