# F19 — Islas en peligro (10 s para rescatarlas)

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 (después de F08 y F11) | Datos | F08 | 15 min | — |

## Objetivo

Cuando tu anillo rodea una isla del rival que no está conectada con su base, la isla no cambia al instante: queda **en peligro** 10 segundos, con cuenta regresiva.
Si el rival la reconecta con su base, se salva. Si no, pasa a tu equipo.
Genera drama en la sala y en la TV: "¡10 segundos para rescatar la isla!".

Si F19 no llega a hacerse, el juego queda con la regla simple de F08 (las islas cambian al instante).

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 3 (reglas 6, 7 y 8), 4 (algoritmo y "Resolución de islas"), 7 (`cells.threat_*`, `captures.kind`), 8 (`conquer`, `resolve_threats`) y 12 (`IslandAlert`).

## Archivos

`supabase/migrations/<timestamp>_islands.sql`, `src/game/IslandAlert.tsx`, y agregar casos a `scripts/smoke.mjs`.
El estilo de las celdas en peligro ya lo dibuja `GameMap` (F05) con `threat_team`.

## Tareas

1. **Migración** (`npx supabase migration new islands`):
   - `create or replace function conquer(p_map text, p_x int, p_y int, p_expected_owner text)` (misma firma, mantené `changed` y el atajo de rendimiento): en el paso 5, las celdas del rival en "adentro" que **no** están en `seguras(A)` reciben `threat_team`, `threat_by`, `threat_until = now() + interval '10 seconds'` en vez de cambiar de dueño. Si ya tenían amenaza, no se cambia. Devolver `threatened`.
   - Al principio de `conquer` (después del bloqueo): si existe alguna amenaza vencida en el mapa (`exists`), `perform resolve_threats(p_map)`.
   - `resolve_threats(p_map)` según SPEC 4 y 8. Una fila en `captures` con `kind = 'island'` por cada isla ganada (agrupá las celdas por `threat_by` y `threat_team`).
   - `conquer` y `resolve_threats` mandan por Broadcast las celdas amenazadas, ganadas o rescatadas (con `threat_team` y `threat_until`), y las filas de `captures` con `kind = 'island'` (SPEC 5).
   - `grant execute on function resolve_threats(text) to anon, authenticated`.
   - `npx supabase db push --remote -p "$SUPABASE_DB_PASSWORD" --yes`.
2. **IslandAlert** `{ mapId, teamId, teams, cells }`:
   - Busca celdas con `threat_until` en el futuro. Agrupa por `threat_team`.
   - Si las celdas amenazadas son de **mi** equipo: banner rojo arriba: "¡Tu isla está rodeada! **N s** para rescatarla".
   - Si las amenazó **mi** equipo: banner: "¡Rodeaste una isla de [rival]! **N s**".
   - Cuenta regresiva con el reloj del cliente (actualizar cada 250 ms). Ojo: el reloj del celular puede diferir del servidor unos segundos; es aceptable.
   - Cuando llega a 0: `supabase.rpc('resolve_threats', { p_map })`. Si hay varias islas, una sola llamada alcanza.
   - `navigator.vibrate?.([60, 40, 60])` cuando aparece una amenaza contra mi equipo.
3. **Feed (F09):** ya muestra las filas con `kind = 'island'` ("se quedó con una isla de N manzanas"). Solo verificá que aparezcan.
4. **TV (F11):** la TV ya llama a `resolve_threats` cuando vence una cuenta regresiva (F11, tarea 6). No toques `TvScreen.tsx`. Solo verificá que funcione con la TV abierta y sin jugadores.
5. **Smoke test** (mapa `test`): con dos usuarios (`test_a` y `test_b`), armar una isla de `test_b` separada de su base y rodearla con `test_a`. Verificar:
   - La jugada que cierra el anillo devuelve `threatened >= 1` y las celdas tienen `threat_until`.
   - Sin rescate: después de 10 s, `resolve_threats` las pasa a `test_a`, y `cells_stolen` de quien cerró el anillo sube.
   - Con rescate: `test_b` roba una celda del anillo antes de los 10 s → `resolve_threats` borra la amenaza y la isla sigue siendo de `test_b`.

## Aceptación

- [ ] Rodear una isla muestra el borde del atacante y el banner con cuenta regresiva en los dos celulares.
- [ ] Sin rescate, a los 10 s (±2 s) la isla cambia de color en todos los clientes.
- [ ] Con rescate, la isla se salva y el banner desaparece.
- [ ] Una zona conectada con la base nunca queda en peligro.
- [ ] El smoke test pasa.

## Plan B

Si en 15 minutos no funciona: revertir a la regla de F08 (islas al instante) con una migración que vuelva a la versión anterior de `conquer`. Avisar a Laín.

## Fuera de alcance

Sonidos. Varias amenazas simultáneas con distintas cuentas regresivas en la misma isla (se usa la primera).
