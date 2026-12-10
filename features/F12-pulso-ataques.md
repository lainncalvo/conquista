# F12 — Pulso de ataques

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P2 | Juego | F07 | 8 min | — |

## Objetivo

Mientras alguien toca una celda, los demás ven un pulso del color de su equipo. Muestra "dónde está la gente".

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 5 (canales) y 12 (contrato de `usePulse`).

## Archivos

`src/game/usePulse.ts`, y cambios chicos en `src/game/useConquest.ts`, `src/game/GameMap.tsx` y `src/game/GameScreen.tsx`.

## Tareas

1. **usePulse(mapId)**: canal `pulse:<mapId>`, Broadcast, evento `tap`, payload `{ x, y, team_id }`, `config.broadcast.self = false`.
   - `sendTap(x, y, teamId)`: máximo 2 por segundo por jugador (descartá el resto). Los mensajes cuentan contra el límite de Realtime (SPEC 5).
   - `pulses`: `Map<cellKey, { teamId, at }>`. Borrá los pulsos de más de 1 s.
2. En `useConquest`: llamar a `sendTap` solo al empezar a mantener apretada una celda.
3. En `GameMap`: feature-state `pulse` (id del equipo atacante) durante 800 ms, y una capa de línea gruesa `cells-pulse` que usa ese estado con el color del atacante. No modifiques `owner` ni `progress`.
4. Opcional: mostrar pulsos también en `TvScreen` (archivo de la pista Sala: coordiná con el principal).

## Aceptación

- [ ] Mantener apretada una celda en una ventana se ve como pulso en la otra.
- [ ] Nunca se mandan más de 2 mensajes por segundo por jugador (ver consola).

## Fuera de alcance

Mostrar cursores o nombres sobre el mapa.
