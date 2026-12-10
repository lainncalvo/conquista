# F05 — Mapa y grilla

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Juego | F03 (y F17 aplicada para probar) | 12 min | F07, F11, F16 |

## Objetivo

Ver Rosario girado 12°, con una celda por manzana alineada con las calles y los colores de cada celda. La pantalla de juego con su layout.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 6 (pantalla Juego), 8 (fórmulas), 10 (datos de Rosario), 11 (mapa y estilo) y 12 (props de `GameMap`, `GameScreen`, `ScoreBar`).

## Archivos

Solo `src/game/GameScreen.tsx`, `src/game/GameMap.tsx`, `src/game/ScoreBar.tsx`.

## Tareas

1. **GameMap** (MapLibre GL JS dentro de un `useEffect`, sin wrappers de React):
   - Crear el mapa con estilo propio (sin URL de estilo): fondo `#0b0d12` + fuente raster Esri (SPEC 11) con su atribución. **No uses CARTO:** pide API key.
   - Vista inicial: `center = [view_lng, view_lat]`, `zoom = view_zoom`, `bearing = -angle_deg`, `maxPitch: 0`. Si viene `focus`, usar ese centro y zoom.
   - Desactivar: `doubleClickZoom`, `dragRotate`, rotación táctil (`touchZoomRotate.disableRotation()`) y rotación por teclado.
   - `maxBounds`: el rectángulo de las celdas existentes + 10 %.
   - Si `interactive` es false (modo TV y vista previa de F14): crear el mapa con `interactive: false`.
   - Al desmontarse: `map.remove()`. En el celular no puede haber más de un mapa vivo a la vez.
   - **Celdas:** al cargar, armar una fuente GeoJSON con una feature por celda existente (`cellPolygon` de `src/lib/geo.ts`), `id` numérico y propiedades `x`, `y`. Guardar un `Map<cellKey, id>`.
   - Capas `cells-fill` y `cells-line` con colores por **feature-state** (`owner`, `base`, `progress`), según SPEC 11. Las expresiones de color se arman con los `teams` (`match` por id de equipo).
   - Cuando cambia `cells`: `setFeatureState` solo en las celdas que cambiaron. **No** uses `setData` para cambios de color.
   - Cuando cambia `progress`: `setFeatureState` con el valor de progreso.
   - Si `interactive` es true: eventos de "mantener apretado" → `onCellPress(x, y, phase)` (detalle en F07 y SPEC 11). En F05 alcanza con emitir `'start'` y `'cancel'`.
   - Feature-state `threat` (`threat_team` de la celda, si `threat_until` es futuro): borde grueso del color de ese equipo (SPEC 11). Lo usa F19.
   - Plan B automático del mapa base: contá los errores de carga de la fuente Esri (`map.on('error')` con `sourceId`). Con más de 5, cambiá a OpenStreetMap oscurecido (SPEC 11).
2. **ScoreBar:** escudo + % de celdas de cada equipo, calculado de `cells` (el total es la cantidad de celdas existentes). Prop `size: 'sm' | 'lg'`.
3. **GameScreen:**
   - Usa `useCells(mapId)`.
   - `focus`: el centro de la base de tu equipo (`cellCenter` de la celda de `base_lat/base_lng`) con zoom 14,5. Así el jugador ya puede tocar.
   - Layout: `ScoreBar` arriba con botón "← Mapas" (`onBack`), `OnlinePill` y **botón de perfil** (círculo de 52 px con tu escudo de 30 px; detalle en la Guía visual de F04, "Perfil del jugador") arriba a la derecha, `GameMap` a pantalla completa, `Feed` abajo, `EnclosureBanner` encima de todo.
   - El botón de perfil abre `<ProfileSheet>` (stub hasta F18) encima del mapa. El mapa no se desmonta.
   - `OnlinePill`, `Feed`, `EnclosureBanner`, `IslandAlert` y `ProfileSheet` ya existen como stubs. Solo renderizalos con sus props.

## Aceptación

- [ ] Se ve Rosario girado: las calles del centro quedan horizontales y verticales, y coinciden con los bordes de las celdas.
- [ ] No hay celdas sobre el río.
- [ ] La base azul está sobre el Gigante de Arroyito y la roja sobre el Coloso (aproximado). Si no, avisá a la pista Datos para ajustar `base_lat/base_lng`.
- [ ] Al entrar, el mapa abre en tu base con zoom 14,5.
- [ ] En el celular: zoom con dos dedos funciona. El mapa no se puede girar. El doble tap no hace zoom.
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Conquista (F07). Realtime (F06). Pulsos (F12). Capa de manzanas (F16).
