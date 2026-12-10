# F03 — Núcleo del cliente

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Principal | F01 | 7 min | F04, F05, F06, F09, F10, F11 |

## Objetivo

La base común del código. Después de esta feature, los otros agentes trabajan en paralelo sin chocar.
Crea los contratos (tipos, cliente, geo, hooks) y **stubs** de todos los componentes con sus props finales.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 5, 6, 8 (fórmulas) y 12 (contratos).

## Archivos

`src/config.ts`, `src/types.ts`, `src/lib/supabase.ts`, `src/lib/geo.ts`, `src/lib/fetchAll.ts`, `src/styles.css`, `src/main.tsx`, `src/App.tsx`, `src/game/useCells.ts` (versión inicial) y los stubs listados abajo.
Borrá el boilerplate de Vite (`App.css`, `assets/`, logos).

## Tareas

1. `src/config.ts`: `APP_NAME = "Conquista"`.
   `src/i18n.ts`: `useLang()` (SPEC 12). Idioma inicial: `localStorage.lang`, o `navigator.language` (empieza con `es` → `es`, si no → `en`). `setLang` guarda en `localStorage` y avisa a todos los componentes (contexto de React o un store chico).
2. `src/types.ts`: tipos de SPEC 12.
3. `src/lib/supabase.ts`: `createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)`.
4. `src/lib/geo.ts`: `cellKey`, `cellOf`, `cellPolygon`, `cellCenter`, `neighbors` (firmas en SPEC 12). Fórmulas de la grilla girada en SPEC 8.
   Probá: `cellOf(rosario, -60.674, -32.914)` → `{ x: 71, y: 100 }`.
5. `src/lib/fetchAll.ts`: trae todas las filas paginando de a 1000 con `.range()`.
   **Importante:** la API de Supabase devuelve como máximo 1000 filas por pedido. Rosario tiene ~5.600 celdas.
6. `src/styles.css`: fondo oscuro, variables CSS (`--bg`, `--fg`, `--muted`, `--card`, `--radius`), fuente del sistema, clase `.btn` (mínimo 48 px de alto), layout mobile first. Importala en `main.tsx`, junto con `maplibre-gl/dist/maplibre-gl.css`.
7. `src/game/useCells.ts` versión inicial: carga `maps`, `teams` y `cells` del mapa (con `fetchAll`). Contrato en SPEC 12. Sin realtime (eso es F06).
8. **Stubs** con las props finales de SPEC 12. Cada stub devuelve un `<div>` con su nombre, o `null` si es un overlay:
   - `src/onboarding/Start.tsx`, `Alias.tsx`, `MapPicker.tsx`, `TeamPicker.tsx`
   - `src/components/Shield.tsx`, `src/components/Toast.tsx`
   - `src/game/GameScreen.tsx`, `GameMap.tsx`, `ScoreBar.tsx`, `EnclosureBanner.tsx` (null), `IslandAlert.tsx` (null), `ProfileSheet.tsx` (null)
   - `src/room/Feed.tsx` (null), `OnlinePill.tsx` (null), `TvScreen.tsx`
9. `src/App.tsx`: máquina de pantallas (SPEC 6):
   - `?tv=1&map=<id>` → `<TvScreen mapId>` sin login.
   - Sin sesión → `Start`. `onPlay`: `signInAnonymously()` si no hay sesión.
   - Sin fila en `profiles` → `Alias`.
   - Con `?map=<id>` → saltea `MapPicker`.
   - Sin fila en `memberships` para ese mapa → `TeamPicker`.
   - Con todo → `GameScreen`. `onBack` → `MapPicker`.
10. `npm run build` sin errores. Commit `F03: núcleo` **directo en `main`** y push (el principal no necesita PR para F03). Vercel despliega solo.
11. Recién ahora el principal lanza los subagentes Juego (F05) y Pantallas/Sala (F04): sus worktrees tienen que salir de un `main` que ya tiene F03.

## Aceptación

- [ ] `npm run build` pasa.
- [ ] En producción: tocar "Jugar" crea un usuario anónimo (se ve en Authentication → Users) y muestra el stub de Alias.
- [ ] Todos los archivos de stubs existen con las props de SPEC 12.

## Fuera de alcance

Diseño de cada pantalla (F04, F05). Realtime (F06).
