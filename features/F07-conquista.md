# F07 — Conquista manteniendo apretado

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Juego | F02, F05 (F06 recomendado) | 12 min | **ENVIAR**, F12, F13 |

## Objetivo

Mantener apretada una celda la conquista. Es el corazón del juego.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 3 (regla 5), 8 (`conquer`), 11 ("Mantener apretado") y 12 (contrato de `useConquest`).

## Archivos

`src/game/useConquest.ts`, `src/components/Toast.tsx`, y cambios chicos en `src/game/GameScreen.tsx` y `src/game/GameMap.tsx` para conectar.

## Tareas

1. **GameMap** (eventos, SPEC 11): con `interactive` true, emitir `onCellPress(x, y, 'start')` al apoyar el dedo (o el mouse) sobre una celda, y `onCellPress(x, y, 'cancel')` si:
   - se suelta antes de tiempo (`touchend` / `mouseup`);
   - el dedo se mueve más de 10 px;
   - aparece un segundo dedo (zoom);
   - el mapa empieza a moverse (`movestart`).
   Evitá el menú del navegador: CSS `-webkit-touch-callout: none; user-select: none;` en el contenedor y `preventDefault` en `contextmenu`.
2. **useConquest** (contrato en SPEC 12):
   - En `'start'`: si la celda es propia o base, no hacer nada. Si no tiene vecino propio (`neighbors` de `src/lib/geo.ts`): toast "Conquistá al lado de tu territorio" y no seguir.
   - Tiempo necesario: **600 ms** si está vacía, **1000 ms** si es del rival.
   - Guardar el dueño de la celda al empezar (`expectedOwner`).
   - Si mientras apretás llega por realtime un cambio de dueño de esa celda: reiniciar el anillo desde 0 con el tiempo nuevo y el nuevo `expectedOwner` (si ahora es tuya, cancelar).
   - Con `requestAnimationFrame`, actualizar `progress` (0..1) de esa celda. `navigator.vibrate?.(10)` al empezar.
   - En `'cancel'`: borrar el progreso de esa celda.
   - Al llegar a 1: `supabase.rpc('conquer', { p_map, p_x, p_y, p_expected_owner: expectedOwner })`.
     - `ok: true` → `setCellLocal` con el nuevo dueño, `navigator.vibrate?.(30)`, y si `enclosed > 0` actualizar `lastEnclosed`.
     - `ok: false` con `changed` → no mostrar error: releer la celda y, si el dedo sigue apoyado, reiniciar el anillo con el tiempo nuevo.
     - `ok: false` con `already_yours` → no mostrar error (un compañero llegó primero).
     - Otros `ok: false` → toast con un texto claro por código: `not_adjacent`, `is_base`, `not_member`, `too_fast` ("Más despacio").
   - Una sola celda a la vez. No mandar dos RPC para la misma celda al mismo tiempo.
3. **Toast:** mensaje corto abajo, 2 s, sin librerías.
4. **Conectar:** `GameScreen` crea `useConquest` y pasa `onCellPress` y `progress` a `GameMap`, y `lastEnclosed` a `EnclosureBanner`.
5. Primera vez en el juego: un cartel chico "Mantené apretada una cuadra pegada a tu territorio" que se va con la primera conquista.

## Aceptación

- [ ] Dos celulares (equipos distintos). Una conquista aparece en el otro en menos de 1 s.
- [ ] Una celda vacía se conquista en ~0,6 s y una del rival en ~1 s. El anillo se ve llenarse.
- [ ] Dos rivales apretando la misma celda vacía: gana el primero, y al otro se le reinicia el anillo con 1 s (no la roba en 0,6 s).
- [ ] Soltar antes o arrastrar el mapa cancela la conquista. El arrastre y el zoom con dos dedos siguen funcionando.
- [ ] Mantener apretado no abre el menú del navegador ni selecciona texto (probar en iPhone y Android).
- [ ] Una celda no pegada muestra el aviso y no cambia.
- [ ] Funciona en la URL de producción, en un celular.

**Cuando pasa la aceptación: el principal hace deploy y le dice a Laín "Enviá el proyecto ahora".**

## Fuera de alcance

Animaciones finas (F13). Pulso para otros jugadores (F12). Banner del encierro (F08). Islas en peligro (F19).
