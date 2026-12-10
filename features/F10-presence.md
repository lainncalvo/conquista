# F10 — Jugadores online

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 | Sala | F03 | 6 min | F14 |

## Objetivo

Mostrar cuántas personas juegan ahora en cada equipo. Genera sensación de multitud.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 5 (canales) y 12 (contratos de `usePresence` y `OnlinePill`).

## Archivos

Solo `src/room/usePresence.ts` y `src/room/OnlinePill.tsx`.

## Tareas

1. **usePresence(mapId, me?)** (contrato en SPEC 12):
   - Canal `presence:<mapId>`, con `config.presence.key` = id del usuario (o un id random si no hay sesión).
   - Si hay `me`: `track({ team_id })` después de `SUBSCRIBED`.
   - Sin `me` (modo TV, lista de mapas): solo escucha.
   - En `sync`: contar personas por `team_id` y el total.
   - Limpiar el canal al desmontar.
2. **OnlinePill:** "● 12 jugando · 7 RC · 5 NOB" con los colores de cada equipo. Chico, arriba a la derecha.
   - Sin emojis (Guía visual de F04). El punto verde es un `span` con CSS: círculo de 8 px, `#3DDC84`.

## Aceptación

- [ ] Con dos ventanas en equipos distintos: muestra 1 y 1.
- [ ] Al cerrar una ventana, el número baja en menos de ~30 s.
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Mostrar la posición de cada jugador en el mapa.
