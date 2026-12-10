# F06 — Sincronización realtime de celdas

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Datos | F03 (y F02 aplicada para probar) | 6 min | multijugador real |

## Objetivo

Que cada cliente vea los cambios de celdas al instante, y que nunca quede desincronizado.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 5 (canales) y 12 (contrato de `useCells`).

## Archivos

Solo `src/game/useCells.ts`. No cambies su contrato (lo que devuelve).

## Tareas

1. Canal público `cells:<mapId>`: `supabase.channel('cells:' + mapId).on('broadcast', { event: 'cells' }, handler)` (SPEC 5). Cada mensaje trae `cells: [{x, y, owner, threat_team, threat_until}]` de una jugada.
2. Aplicá todas las celdas de un mensaje en un solo `setState`. Si el mensaje trae `refetch: true`, recargá todo con `fetchAll`.
3. Respaldo: recargá todas las celdas (con `fetchAll`) cada 15 s, y cuando la pestaña vuelve a estar visible (`visibilitychange`).
4. `setCellLocal(cell)`: actualiza una celda local antes de que llegue el evento (lo usa F07).
5. Limpiá el canal y los timers al desmontar o al cambiar de mapa.
6. Logueá en consola el estado de la suscripción (`SUBSCRIBED`, `CHANNEL_ERROR`).

## Aceptación

- [ ] Con dos ventanas abiertas: un mensaje de prueba desde el SQL Editor aparece en las dos en menos de 1 s. Por ejemplo: `select realtime.send(jsonb_build_object('cells', jsonb_build_array(jsonb_build_object('x',85,'y',68,'owner','newells'))), 'cells', 'cells:rosario', false);` (la celda puede no existir: elegí una con `select x, y from cells where map_id='rosario' and not is_base limit 1`). Con F07 lista: una conquista en una ventana aparece en la otra.
- [ ] Al volver de otra pestaña, el mapa se recarga.
- [ ] `npx tsc --noEmit` sin errores.

## Plan B

Si los mensajes no llegan: revisá que el cliente no use `private: true` y que `conquer` mande con `private => false`. Si sigue sin andar, pasá a Postgres Changes (`postgres_changes`, evento `UPDATE`, tabla `cells`, filtro `map_id=eq.<mapId>`; las tablas ya están en la publicación), bajá la recarga a cada 5 s y avisá a Laín.

## Fuera de alcance

Feed (F09), presence (F10), pulsos (F12).
