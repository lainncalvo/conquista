# F09 — Feed de jugadas

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 | Sala | F03 (y F02 aplicada) | 6 min | F11 |

## Objetivo

Mostrar las últimas jugadas en vivo. Hace que el juego se sienta vivo y social.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 5 (canales), 7 (`captures`) y 12 (props de `Feed`).

## Archivos

Solo `src/room/Feed.tsx`.

## Tareas

1. Al montar: traer las últimas `limit` filas de `captures` del mapa, ordenadas por `created_at desc`.
2. Canal público `feed:<mapId>`: Broadcast, evento `capture` (lo manda `conquer` desde la base, SPEC 5). Plan B: `postgres_changes`, evento `INSERT`, tabla `captures`, filtro `map_id=eq.<mapId>`. Agregar arriba y cortar a `limit`.
3. Texto:
   - `enclosed = 0`: "**Juan** (Central) conquistó una manzana"
   - `enclosed > 0`: "**Juan** (Central) encerró N manzanas"
   - `kind = 'island'` (F19): "**Juan** (Newell's) se quedó con una isla de N manzanas"
   - Sin emojis (Guía visual de F04): el color del equipo va en un cuadradito o en el nombre.
   - Nombre del equipo y color desde `teams`.
4. Variante `compact` (juego): 3 líneas, texto chico, fondo semitransparente.
   Variante `tv`: `limit` líneas, texto grande.
5. Animación simple al entrar una fila nueva (fade in).

## Aceptación

- [ ] Una conquista en otra ventana aparece en el feed en menos de 1 s.
- [ ] El feed no tapa el mapa en el celular (máximo ~25 % de la altura).
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Ranking de jugadores.
