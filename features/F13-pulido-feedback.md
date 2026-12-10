# F13 — Pulido de feedback

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P2 | Juego | F07, F08 | 8 min | — |

## Objetivo

Que cada acción se sienta bien. Es lo que hace que alguien se lo muestre a un amigo.

## Leé antes

`AGENTS.md`. `SPEC.md` sección 6 (feedback al mantener apretado).

## Archivos

Solo efectos visuales en `src/game/GameMap.tsx`, `src/game/EnclosureBanner.tsx` y CSS en `src/styles.css` (solo clases nuevas con prefijo `fx-`).

## Tareas (en este orden; cortá cuando se acabe el tiempo)

1. **Anillo de progreso** más claro mientras mantenés apretado: la celda se llena de forma continua con el color de tu equipo, y late suave al completarse.
2. **Flash** al conquistar: la celda brilla 300 ms.
3. **Celdas encerradas:** aparecen en cascada (delay corto por celda) en vez de todas juntas.
4. **Banner del encierro** con escala y rebote.
5. Respetá `prefers-reduced-motion`: sin animaciones si está activo.

## Aceptación

- [ ] Las animaciones no bajan los FPS en un celular (sin tirones al tocar).
- [ ] Nada de esto cambia la lógica ni los datos.

## Fuera de alcance

Sonido. Confetti con librerías.
