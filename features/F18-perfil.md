# F18 — Perfil del jugador

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P2 (la primera de las P2) | Pantallas | F02 (columnas de robos), F05 | 10 min | — |

## Objetivo

Durante la partida, un botón abre tu perfil: el escudo de tu equipo en grande, tu alias y una placa:
**"Le robé N manzanas de Rosario a [escudo] Newell's"**.
La pantalla es **temática** según tu equipo (Central o Newell's). Está pensada para sacarle captura y compartir: cumple "¿se lo mostrarías a un amigo?".

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 6 (Juego), 7 (`memberships`), 11 (escudos) y 12 (props de `ProfileSheet`). La sección "Perfil del jugador (F18)" al final de `features/F04-onboarding.md` (tamaños, fondos CSS y colores de la placa).
Diseño: https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2#artboard-Perfil (Central) y `#artboard-Perfil-nob` (Newell's).

## Archivos

Solo `src/game/ProfileSheet.tsx`. El botón ya existe en `GameScreen` (F05) y abre este componente.

## Datos

- `memberships` del usuario en el mapa: `cells_conquered` (total) y `cells_stolen` (robadas a otro equipo, incluye las robadas por encierro). Las mantiene `conquer` (F02 y F08).
- `profiles.nickname`.
- Equipo rival: el otro equipo del mapa (Rosario tiene 2). Si en el futuro un mapa tiene más de 2 equipos, el texto pasa a "Le robé N manzanas a los rivales".
- Leer al abrir. No hace falta realtime.

## Tareas

1. **ProfileSheet** `{ mapId, teamId, teams, onClose }` (SPEC 12): hoja desde abajo a pantalla completa. Se cierra con dos botones (como el diseño): una X de 48 px arriba a la derecha (`aria-label`) y "Volver al mapa" de 56 px abajo (fondo `#F4F5F7`). Cierre con gesto hacia abajo solo si es simple.
2. Contenido, de arriba hacia abajo (medidas en la Guía visual de F04, sección "Perfil del jugador"):
   1. `<Shield team={miEquipo} size={128} />` dentro de un círculo de 176 px (`rgba(11,13,18,.88)`, borde 5 px).
   2. Alias en grande.
   3. **Placa:** "Le robé" · **N** (número enorme) · "manzanas de Rosario a" · `<Shield team={rival} size={40} />` + nombre del rival.
   4. Chico: "Conquistaste M manzanas en total".
3. **Tema por equipo** (según la Guía visual de F04):
   - Central: azul `#1E4FD8` y amarillo `#FFD100` (por ejemplo, bastones verticales).
   - Newell's: rojo `#D7263D` y negro `#111111` (por ejemplo, fondo mitad y mitad).
   - Los colores salen de `teams` (`color_primary`, `color_secondary`): no escribas "central" ni "newells" en el código. Así sirve para otras ciudades.
4. Con N = 0: "Todavía no le robaste manzanas a [rival]. ¡Salí a buscarlas!".

## Aceptación

- [ ] El botón de perfil abre la hoja. La X y "Volver al mapa" vuelven al mapa sin recargarlo.
- [ ] Después de robar una celda enemiga, el número sube en 1 al volver a abrir el perfil.
- [ ] Después de un encierro que incluye celdas enemigas, el número sube en esa cantidad.
- [ ] Se ve bien con los dos equipos (probá con dos usuarios).
- [ ] Se ve bien en 360 y 375 px de ancho.
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Botón para compartir la imagen. Ranking de jugadores. Logros.
