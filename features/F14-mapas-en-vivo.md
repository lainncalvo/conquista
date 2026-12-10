# F14 — Mapas en vivo

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P2 | Pantallas | F04, F05, F10 | 10 min | — |

## Objetivo

Que el onboarding se vea como el juego: el **mapa real de Rosario con los cuadrados y los colores de cada equipo**, en vivo, y cuánta gente juega.
Es el mismo estilo de la pantalla de juego (mapa oscuro, grilla alineada con las calles). Prepara la visión multi-ciudad del pitch.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 6 (elegir mapa), 11 (mapa y estilo), 12 (contratos) y 13 (ciudades nuevas). La Guía visual de `features/F04-onboarding.md`.

## Archivos

`src/onboarding/MapPicker.tsx`, `src/onboarding/MapPreview.tsx` (nuevo). Opcional: `src/onboarding/Start.tsx` (fondo).

## Tareas

1. **MapPreview** `{ mapId: string; height: number }`:
   - Usa `useCells(mapId)` y `<GameMap interactive={false} />` de F05. No dupliques la lógica del mapa.
   - Vista del mapa completo (`view_lat`, `view_lng`, `view_zoom`), con el mismo giro que el juego.
   - Mientras carga: un rectángulo del color de fondo con un brillo suave.
2. **MapPicker:** reemplazar el espacio de vista previa de la tarjeta de Rosario por `MapPreview`. Agregar la pastilla "● N jugando ahora" con `usePresence(mapId)` sin `me` (el punto verde es CSS, sin emoji).
3. **Ciudades "Próximamente"** (solo si Laín da la lista): una migración que inserta filas en `maps` con `status = 'soon'` y sin equipos. Esa migración es de la pista Datos: pedísela. Estas tarjetas no tienen mapa.
4. Opcional: fondo de `Start` con `MapPreview` de Rosario a pantalla completa, oscurecido con un degradé hacia abajo (donde están el nombre y "Jugar").

**Rendimiento en el celular:** nunca más de un mapa MapLibre a la vez en pantalla. `GameMap` tiene que llamar a `map.remove()` al desmontarse (F05). Si el celular se pone lento, plan B: vista previa estática (una captura del mapa en `public/`).

## Aceptación

- [ ] La tarjeta de Rosario muestra el mapa real con los cuadrados y los colores actuales.
- [ ] "N jugando" coincide con `OnlinePill` del juego.
- [ ] La pantalla carga en menos de 2 s en el celular y el scroll no se traba.

## Fuera de alcance

Mapas jugables de otras ciudades.
