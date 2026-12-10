# features/ — Lista de features

Cada archivo `Fxx-*.md` es una feature **aislada**. Un agente (Claude Code, OpenCode u otro) puede tomar un archivo y hacerlo solo.
Todas las features siguen las reglas de `AGENTS.md` y los contratos de `SPEC.md`.

## Prioridades

- **P0** = necesario para enviar el proyecto (minuto ~45). Sin esto no hay juego.
- **P1** = necesario para el pitch y los votos (antes del minuto 75).
- **P2** = solo si sobra tiempo (minutos 75–85).

## Lista

| ID | Feature | Prio | Pista | Depende de | Tiempo | Archivos |
|---|---|---|---|---|---|---|
| F01 | [Infraestructura](F01-infraestructura.md) | P0 | Principal | — | 12 min | scaffold, `.env*`, `supabase/config.toml` |
| F02 | [Base de datos](F02-base-de-datos.md) | P0 | Datos | F01 (para el push) | 10 min | `supabase/migrations/*_schema.sql` |
| F17 | [Grilla de Rosario (datos)](F17-grilla-rosario.md) | P0 | Datos | F01, F02 (para el push) | 12 min | `scripts/build-grid.mjs`, `supabase/migrations/*_rosario.sql`, `public/manzanas.geojson` |
| F03 | [Núcleo del cliente](F03-nucleo-cliente.md) | P0 | Principal | F01 | 7 min | `src/App.tsx`, `src/config.ts`, `src/types.ts`, `src/lib/*`, `src/styles.css`, stubs |
| F04 | [Onboarding](F04-onboarding.md) | P0 | Pantallas | F03 | 12 min | `src/onboarding/*`, `src/components/Shield.tsx` |
| F05 | [Mapa y grilla](F05-mapa-grilla.md) | P0 | Juego | F03, F17 | 12 min | `src/game/GameScreen.tsx`, `src/game/GameMap.tsx`, `src/game/ScoreBar.tsx` |
| F06 | [Sincronización realtime](F06-sync-realtime.md) | P0 | Datos | F03 | 6 min | `src/game/useCells.ts` |
| F07 | [Conquista manteniendo apretado](F07-conquista.md) | P0 | Juego | F02, F05 | 12 min | `src/game/useConquest.ts`, `src/components/Toast.tsx` + conexión en `GameScreen.tsx` y `GameMap.tsx` |
| F08 | [Encierro](F08-encierro.md) | P1 | Datos | F02 | 15 min | `supabase/migrations/*_enclosure.sql`, `scripts/smoke.mjs`, `src/game/EnclosureBanner.tsx` |
| F09 | [Feed de jugadas](F09-feed.md) | P1 | Sala | F03 | 6 min | `src/room/Feed.tsx` |
| F10 | [Jugadores online](F10-presence.md) | P1 | Sala | F03 | 6 min | `src/room/OnlinePill.tsx`, `src/room/usePresence.ts` |
| F11 | [Modo TV + QR](F11-modo-tv.md) | P1 | Sala | F05, F09, F10 | 12 min | `src/room/TvScreen.tsx` |
| F12 | [Pulso de ataques](F12-pulso-ataques.md) | P2 | Juego | F07 | 8 min | `src/game/usePulse.ts`, `src/game/GameMap.tsx` |
| F13 | [Pulido de feedback](F13-pulido-feedback.md) | P2 | Juego | F07, F08 | 8 min | `src/game/*` (solo efectos) |
| F14 | [Mapas en vivo](F14-mapas-en-vivo.md) | P2 | Pantallas | F04, F05, F10 | 10 min | `src/onboarding/MapPicker.tsx`, `src/onboarding/MapPreview.tsx` |
| F15 | [Branding, meta y README](F15-branding-meta.md) | P1 (README) / P2 (meta) | Principal | F01 | 8 min | `README.md`, `index.html`, `public/favicon.svg` |
| F19 | [Islas en peligro (10 s)](F19-islas-en-peligro.md) | P1 | Datos | F08 | 15 min | `supabase/migrations/*_islands.sql`, `src/game/IslandAlert.tsx`, `scripts/smoke.mjs` |
| F16 | [Capa de manzanas](F16-capa-manzanas.md) | P2 | Juego | F05, F17 | 5 min | `src/game/GameMap.tsx` |
| F18 | [Perfil del jugador](F18-perfil.md) | P2 | Pantallas | F02, F05 | 10 min | `src/game/ProfileSheet.tsx` |

Los tiempos son estimados para un agente con IA. Son sin depurar.

## Dependencias

```
F01 Infra ──┬──► F02 Base de datos ──┬──► F17 Grilla Rosario ──► F05 (para probar), F16
            │                        ├──► F07 Conquista ──► F12 Pulso
            │                        └──► F08 Encierro ───► F19 Islas 10 s, F13 Pulido
            └──► F03 Núcleo ──┬──► F04 Onboarding ──► F14 Mapas en vivo (también usa F10)
                              ├──► F05 Mapa ──► F07, F11, F16
                              ├──► F06 Sync
                              ├──► F09 Feed ──► F11 TV
                              └──► F10 Presence
F15 Branding: en cualquier momento después de F01.
F18 Perfil: después de F05 (los datos de robos ya los cuenta `conquer` desde F02).
```

**Nota:** F02 y F17 se pueden **escribir** desde el minuto 0. Solo los `db push` esperan a F01 (y F17 espera a F02).
F08 también se puede escribir temprano. Solo reemplaza la función `conquer`.

## Pistas

Cada feature la hace **un subagente**, en su propio worktree y su propia rama (`fXX-<nombre>`). El agente principal los lanza y mergea sus PRs (`PLAN.md` secciones 3 y 4).
Una pista agrupa features que tocan los mismos archivos: van **una después de otra**, nunca en paralelo.

| Pista | Features (en orden) | Quién |
|---|---|---|
| **Principal** | F01, F03, F15 + lanzar subagentes, revisar y mergear PRs | Agente principal (Claude Code) |
| **Datos** | F02 → F17 → F06 → F08 → F19 | Subagente Datos (único que crea y aplica migraciones) |
| **Juego** | F05 → F07 → F13 → F12 → F16 | Subagente Juego |
| **Pantallas y Sala** | F04 → F09 → F10 → F11 → F18 → F14 | Subagente Pantallas/Sala |

Máximo **3 subagentes a la vez**, más el principal.

## Olas (orden en el tiempo)

| Ola | Minutos | Principal | Datos | Juego | Pantallas/Sala |
|---|---|---|---|---|---|
| 0 | 0–8 | F01 (pasos 1–3) | — | — | — |
| 1 | 8–18 | F01 (resto) → F03 | F02 → F17 | — | — |
| 2 | 18–34 | Mergear F02, F17, F03 | F06 | F05 | F04 |
| 3 | 34–47 | Mergear → **ENVIAR** al mergear F07 | F08 | F07 | F09 → F10 |
| 4 | 47–75 | Mergear y probar con Laín. README (F15) | F19 | F13 | F11 → F18 |
| 5 | 75–85 | Meta (F15). Mergear | — | F12 → F16 | F14 |
| — | 85–90 | **Congelado** | — | — | — |

Con **un solo agente**, el orden es: F01 → F02 → F17 → F03 → F05 → F06 → F04 → F07 → **ENVIAR** → F08 → F11 → F19 → F09 → F10 → F18 → F15 → F13 → F12 → F14 → F16.

## Reglas para subagentes

1. Leé `AGENTS.md`, tu archivo de feature y las secciones de `SPEC.md` que indica.
2. Trabajá en tu worktree y tu rama `fXX-<nombre>`. Copiá `.env.local` del folder principal (nunca lo subas a git) y corré `npm ci`.
3. Tocá **solo** los archivos de la sección "Archivos" de tu feature.
4. **No cambies** `src/types.ts`, `src/lib/*`, `src/App.tsx`, `src/styles.css` (salvo clases nuevas `fx-` si tu feature lo dice) ni `package.json`. Si necesitás un cambio ahí, pedíselo al agente principal.
5. **Migraciones:** solo la pista Datos las crea y las aplica (`db push`), apenas las termina.
6. **Textos en dos idiomas:** todo texto visible usa `useLang()` (`src/i18n.ts`) y un diccionario local `TEXT = { es, en }` en tu archivo. Los textos están en la Guía visual de F04; si falta uno, traducilo vos.
7. Antes de entregar: `npx tsc --noEmit` y `npm run build` sin errores.
8. Entregá con commit `FXX: <resumen>`, `git push -u origin HEAD` y `gh pr create --base main`. **No mergees**: lo hace el principal.
9. En el PR y en tu respuesta: qué hiciste, cómo probarlo en el celular, qué falta.
