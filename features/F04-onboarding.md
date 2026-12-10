# F04 — Onboarding

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Pantallas | F03 (y F02 aplicada para probar) | 12 min | F14 |

## Objetivo

Las 4 pantallas antes de jugar: Inicio → Alias → Elegir mapa → Elegir equipo. Rápidas, claras, mobile first.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 6, 8 (`join_map`), 11 (escudo, `crest_url`) y 12 (props).

## Archivos

Solo `src/onboarding/Start.tsx`, `Alias.tsx`, `MapPicker.tsx`, `TeamPicker.tsx` y `src/components/Shield.tsx`.
No toques `App.tsx`: ya llama a estos componentes con las props de SPEC 12.

## Tareas

1. **Shield** `{ team, size }`: siempre un cuadrado de `size × size`.
   - Si `team.crest_url` existe: `<img src={team.crest_url}>` con `width = height = size`, `object-fit: contain` y `alt` = nombre del equipo. El escudo de Central es alto (512 × 916): no se tiene que deformar.
   - Plan B: si no hay `crest_url`, o la imagen da error (`onError`), mostrar el SVG de escudo: fondo `color_primary`, borde `color_secondary`, `initials` en el centro.
2. **Start:** `APP_NAME` grande, `TAGLINE`, botón "Jugar" → `onPlay()`.
3. **Alias:** campo de 3 a 20 caracteres, botón "Seguir". Hace `insert` en `profiles` con `id = user.id`. Si ya existe, `update`. Después `onDone()`.
4. **MapPicker (v1):**
   - Lista de `maps` con `status in ('live','soon')`, ordenada por `sort`.
   - Tarjeta grande por mapa: nombre y país arriba. Abajo, chico: escudo de cada equipo + % (de `map_scores`).
   - `soon`: tarjeta gris, "Próximamente", no se puede tocar.
   - Tocar una tarjeta `live` → `onPick(mapId)`.
   - La vista previa (mapa real con cuadrados: `MapPreview`, F14) y "N jugando" son F14. Mientras tanto, dejá el espacio de 188 px de alto (un rectángulo con gradiente del color de los equipos).
5. **TeamPicker:** título "Elegí tu equipo en <mapa>". Un escudo grande y el nombre por equipo. Aviso: "Tu equipo es para siempre en este mapa." Tocar → RPC `join_map` → `onJoined(teamId)`. Si `ok: false`, mostrar el error.

Diseño: fondo oscuro, una acción por pantalla, botones grandes, textos cortos.

## Aceptación

- [ ] En incógnito: Jugar → alias → Rosario → Central → llega al `GameScreen`.
- [ ] Al recargar, entra directo al juego.
- [ ] Existen las filas en `profiles` y `memberships`.
- [ ] Se ve bien en 375 px de ancho.
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Vista previa con mapa real y cuadrados (`MapPreview`, F14) y jugadores online en la tarjeta (F14). Fondo animado del Inicio (F14).

## Guía visual

Diseño de referencia (Claude Design): https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2
Ese artifact es la **fuente principal**. Para leerlo desde Claude Code: herramientas de artifacts, `list_files` y `read_file` con el slug `d56a767e-29cc-4ce9-bbe6-1b1706e5fa8f` (las pantallas están en `project/*.dc.html`).
Backup local (solo si no podés leer el artifact): `design/` (ver `design/README.md`).
Fila 1: español, 375 × 812. Fila 2: inglés. Fila 3: prueba en 360 × 740 (Android chico). Los mapas del diseño son imágenes reales (Esri + grilla de F17) con una partida simulada.
Pantallas: 1 Inicio, 2 Alias, 3 Elegir mapa, 4 Elegir equipo, 5 Juego. Extra: 6 Modo TV (F11, 1920 × 1080): https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2#artboard-TV
Los botones del diseño navegan: probalo con Play.

**Reglas mobile (siempre celular, se entra por QR):**

- Diseño para 375 × 812. Probá también 360 px de ancho. Ancho fluido (`width: 100%`), nada fijo en 375.
- Zonas seguras: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. Arriba: `padding-top: calc(env(safe-area-inset-top) + 12px)` (en el diseño, 56 px). Abajo: `padding-bottom: calc(env(safe-area-inset-bottom) + 16px)` (en el diseño, 40 px).
- Toques: mínimo 48 px. Botón principal: 60 px de alto.
- La acción principal va en la mitad de abajo. En Elegir mapa y Elegir equipo, el contenido se apila desde abajo: un espaciador `flex: 1` entre el encabezado y el título.
- Texto de cuerpo: 16 px o más. Solo etiquetas chicas en 14–15 px. Alto contraste (se juega al sol).

**Estilo mapa (el mapa real es el protagonista, como en la maqueta `mapa-rosario-v2.html`):**

- Mapa base: Esri World Dark Gray (SPEC 11), girado `bearing ≈ 12°` para que las calles queden derechas.
- Encima, la grilla (una celda por manzana, sin río):
  - Vacía: solo borde `#9aa3b5`, opacidad 0.18.
  - Con dueño: relleno `color_primary` opacidad 0.55, borde `color_secondary` opacidad 0.8 (Central amarillo, Newell's negro).
  - Base: relleno opacidad 0.85.
  - Ancho del borde: 0.3 px en zoom 11, 1 px en zoom 15.
  - Celda que se está conquistando (mantener apretado): relleno del color del jugador (0.3 → sube con el progreso), borde blanco de 3 px y un **anillo que se llena** encima (ver Juego).
  - Celda en peligro (isla rodeada, F19): borde de 4 px del color `color_primary` **del equipo que rodea** (rojo más claro `#FF3B52` para Newell's) + halo de 12 px, opacidad 0.35, `line-blur` 4. Late: el ancho del borde va de 3 a 6 px y vuelve, cada 1 s.
- La UI flota sobre el mapa: paneles `rgba(16,19,27,0.9)`, radio 14 px, sin borde.
- Atribución siempre visible: "Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors" (10 px, `#8A93A5`).
- MapLibre: en la prueba, una capa con `line-width` según `feature-state` no se dibujó. Para el borde blanco de la celda con progreso, usá una fuente y una capa aparte.

**Idioma (ES / EN):**

- En Inicio, arriba a la derecha: selector "ES | EN" con ícono de globo. Botones de 48 px, `aria-pressed`. El activo: fondo `#F4F5F7`, texto `#0B0D12`.
- El idioma vale para todas las pantallas. Guardalo en `localStorage` (`lang`). Por defecto: `navigator.language` empieza con `es` → `es`, si no → `en`.
- `APP_NAME` ("Conquista"), nombres de clubes y ciudades no se traducen.
- Textos (`es` / `en`):

| Clave | es | en |
|---|---|---|
| tagline | Conquistá tu ciudad, cuadra por cuadra. | Conquer your city, block by block. |
| play | Jugar | Play |
| back | Volver | Back |
| step | Paso N de 3 | Step N of 3 |
| aliasTitle | ¿Cómo te llamamos? | What should we call you? |
| aliasLabel | Tu alias | Your nickname |
| aliasPlaceholder | Ej: Rosarino10 | E.g. Rosarino10 |
| aliasHelp | Entre 3 y 20 caracteres. | 3 to 20 characters. |
| next | Seguir | Next |
| mapTitle | Elegí un mapa | Pick a map |
| playingNow | N jugando ahora | N playing now |
| soon | Próximamente | Coming soon |
| teamTitle | Elegí tu equipo en {mapa} | Pick your team in {map} |
| teamForever | Tu equipo es para siempre en este mapa. | Your team is forever on this map. |
| tapToJoin | Tocá para unirte | Tap to join |
| enclosed | ¡Encerraste N celdas! | You enclosed N cells! |

**Colores** (tema oscuro, la UI es neutra; el color es de los equipos):

| Uso | Color |
|---|---|
| Fondo | `#0B0D12` |
| Superficie (tarjetas, campo) | `#161A22` |
| Borde / pista vacía | `#2A3040` |
| Botón deshabilitado | fondo `#1F2430`, texto `#6B7385` |
| Texto | `#F4F5F7` |
| Texto secundario | `#C9CED8` |
| Texto apagado (ayudas, contadores, placeholder) | `#A3ABBA` (placeholder `#8A93A5`) |
| Tarjeta "Próximamente" | fondo `#12151C`, borde punteado `#2A3040`, texto `#8A93A5` |
| Online | punto `#3DDC84` |
| Aviso | ícono `#FFD166` |
| Equipos | Central `#1E4FD8` / `#FFD100`. Newell's `#D7263D` / `#111111` (SPEC 10). |

**Tipografía** (Google Fonts):

- Títulos y botones: `Barlow Condensed` 800, MAYÚSCULAS.
  - Nombre en Inicio: 68 px, line-height 0.9.
  - Título de pantalla (`h1`): 44 px, line-height 1.
  - Nombre de ciudad / equipo: 30 px.
  - Texto del botón: 26 px, letter-spacing 1 px.
- Texto: `Inter` 400–700. Tagline 20 px (500). Label, ayudas y avisos 16 px. Porcentajes 18 px (700, `tabular-nums`).
- Link: `https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=Inter:wght@400;500;600;700&display=swap`

**Espaciado:**

- Padding lateral 24 px. Escala de 4/8: 8, 12, 16, 24, 32.
- Radios: botón 16 px, tarjeta de mapa 20 px, tarjeta de equipo 24 px, tarjeta chica 16 px.

**Componentes:**

- **Encabezado de paso** (Alias, Mapa, Equipo): flecha "Volver" (48 px, `aria-label`) + 3 barras de 4 px (llenas `#F4F5F7`, vacías `#2A3040`) + texto "1/3".
- **Botón principal:** fondo `#F4F5F7`, texto `#0B0D12`, ancho completo. Uno solo por pantalla.
- **Shield** (`src/components/Shield.tsx`): siempre dentro de un cuadrado de `size × size`. Tamaños: 120 px (elegir equipo), 28 px (tarjeta de mapa), 24 px (barra del juego), 30 px (botón de perfil).
  - Con `team.crest_url`: `<img>` con `object-fit: contain`, `display: block` y `alt` con el nombre del equipo. Los escudos reales están en `public/escudos/` (`central.svg`, `newells.svg`).
  - Central es azul oscuro y se pierde sobre el fondo: agregale `filter: drop-shadow(0 0 1.5px rgba(255,255,255,0.5))`. Newell's ya tiene borde blanco.
  - Plan B (sin `crest_url` o con `onError`): SVG `viewBox 0 0 100 100`, camino `M50 6L88 18V50C88 72 72 88 50 96C28 88 12 72 12 50V18Z`. Relleno `color_primary`, borde `color_secondary` (5–8 de grosor) y un contorno exterior `rgba(255,255,255,0.25)` para que el borde negro de Newell's se vea sobre fondo oscuro. Iniciales `Barlow Condensed` 800 en `color_secondary`; si `color_secondary` es oscuro, en blanco.
- **Inicio:** fondo = mapa de la ciudad con los territorios de los dos equipos (zoom ~11, sin interacción). Se oscurece hacia abajo: `linear-gradient(to bottom, rgba(11,13,18,.15) 0%, transparent 25%, rgba(11,13,18,.75) 60%, #0B0D12 78%)`. Selector de idioma arriba a la derecha. Abajo: nombre, tagline y "Jugar". Plan B: fondo `#0B0D12` liso.
- **Alias:** campo de 60 px (fondo `#161A22`, borde 2 px `#2A3040`, borde claro al enfocar, texto 20 px). Abajo del campo: ayuda y contador "N/20". "Seguir" deshabilitado con menos de 3 caracteres. Con el teclado abierto, "Seguir" queda visible arriba del teclado.
- **Tarjeta de mapa:** vista previa de 188 px = mapa real con cuadrados (`MapPreview`, F14: reutiliza `GameMap` con `interactive={false}`). Pastilla "● N jugando ahora" arriba a la izquierda (panel `rgba(16,19,27,0.9)`). Debajo: nombre + país + flecha. Después: escudo 28 px + % de cada equipo (Central a la izquierda, Newell's a la derecha) y una barra de 6 px con los dos %. Toda la tarjeta es el botón.
- **Próximamente:** grilla de 2 columnas, tarjetas de 120 px con candado. No se pueden tocar. (Córdoba y Buenos Aires son ejemplos: la lista la define Laín.)
- **Elegir equipo:** fondo = el mismo mapa de la ciudad, oscurecido (`rgba(11,13,18,.55)` arriba → `.94` desde el 60 %). Título, después el aviso (panel `rgba(16,19,27,0.9)`, ícono de info amarillo) y abajo las dos tarjetas, una abajo de la otra. Tarjeta: escudo de 120 px + nombre (30 px) + "Tocá para unirte". Fondo: panel oscuro con un tinte del color del equipo al 22–24 %; borde 2 px `color_primary`.
- **Juego (pantalla 5):** mapa a pantalla completa, zoom 14,5 (celdas de ~46 px). Arriba (debajo de la zona segura): botón mapas 52 px + panel de marcador (escudos 24 px, % en 17 px, barra de 6 px) + panel online "● N" + botón de perfil 52 px. Abajo: feed en un panel, 3 filas de 16 px (cuadradito del color del equipo, **alias** + acción, tiempo en `#A3ABBA`), y la atribución de Esri.
  - **Anillo de conquista:** SVG de 80 px centrado en la celda que se aprieta (en el dedo). Círculo `r = 34`, empieza arriba (`rotate(-90deg)`). Capas: contorno oscuro `rgba(11,13,18,.75)` de 9 px, pista `rgba(255,255,255,.35)` de 5 px, progreso de 5 px con punta redonda en `color_secondary` del jugador (si es oscuro, blanco). El progreso es `stroke-dasharray: (p × 213.6) 213.6`, con p de 0 a 1 en 0,6 s (vacía) o 1 s (rival). Si se cancela, el anillo desaparece.
  - **Ayuda la primera vez:** globo `rgba(16,19,27,.94)`, radio 14 px, flechita de 10 px hacia la celda, ícono de mano amarillo de 28 px, texto 16 px (600): "Mantené apretada una cuadra pegada a tu territorio". Se va con la primera conquista (guardar `localStorage.hintHold = 1`).
- **Banner de encierro:** arriba del centro (no tapa la celda que se aprieta), girado −3°, `Barlow Condensed` 44 px, fondo `color_primary`, texto y borde `color_secondary` (para Newell's: texto blanco). Dura 2 s.
- **Isla en peligro (F19, pantalla 8):** banner arriba (`top` = barra + 16 px; en el diseño 122 px), de borde a borde con 12 px de margen, radio 18 px, padding 14–16 px, sombra `0 14px 36px rgba(0,0,0,.55)`.
  - Fila: reloj de 84 px (círculo `#0B0D12`, anillo de 6 px que se vacía: `stroke-dasharray: (s/10 × 220) 220`, número de segundos en `Barlow Condensed` 800, 50 px, blanco) + texto: título `Barlow Condensed` 800, 28 px, mayúsculas; subtítulo Inter 17 px (700).
  - Debajo: barra de 6 px que se vacía (fondo `rgba(255,255,255,.22)`).
  - **Víctima** (la isla es de mi equipo): fondo `#D7263D`, borde 3 px blanco, todo blanco. "¡Tu isla está rodeada!" / "N s para rescatarla". Vibrar `[60, 40, 60]`.
  - **Atacante** (mi equipo rodea): fondo `rgba(16,19,27,.94)`, borde 3 px `#D7263D`, anillo y barra `#FF3B52`. "¡Rodeaste una isla de {rival}!" / "En N s es tuya".
  - Usá `role="alert"`. Cuando la isla se rescata o se gana, el banner se va (si se gana, mostrá el banner de encierro).
  - Textos EN: "Your island is surrounded!" / "N s to rescue it" · "You surrounded a {rival} island!" / "Yours in N s" · Ayuda: "Press and hold a block next to your territory".

Sin emojis en la UI: el punto verde y los íconos son SVG o CSS.

**Perfil del jugador (F18):** diseño en https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2#artboard-Perfil (Central) y `#artboard-Perfil-nob` (Newell's).

- **Botón en el juego:** círculo de 52 px en la barra de arriba, a la derecha del panel online. Fondo `rgba(16,19,27,0.9)`, borde 2 px `color_secondary` del equipo del jugador (para Newell's usá `#D7263D`, porque el negro no se ve), escudo de 30 px adentro. `aria-label` "Tu perfil".
- **Pantalla completa** (o hoja desde abajo a pantalla completa). Cerrar: botón X de 48 px arriba a la derecha + botón "Volver al mapa" de 56 px abajo (fondo `#F4F5F7`).
- **Fondo temático** + un velo `linear-gradient(to bottom, rgba(11,13,18,.25), rgba(11,13,18,.35) 45%, rgba(11,13,18,.8))`:
  - Central: bastones verticales, `repeating-linear-gradient(90deg, #1E4FD8 0 46.875px, #FFD100 46.875px 93.75px)` (8 bastones en 375 px).
  - Newell's: mitad y mitad, `linear-gradient(90deg, #D7263D 50%, #111111 50%)`.
- **De arriba hacia abajo** (todo centrado, 24 px a los costados):
  1. Escudo real de 128 px dentro de un círculo de 176 px (`rgba(11,13,18,.88)`, borde 5 px: Central `#FFD100`, Newell's `#D7263D`).
  2. Alias: `Barlow Condensed` 800, 46 px, mayúsculas, en una etiqueta `#0B0D12` girada −2°. Si el alias tiene más de 12 caracteres, bajalo a 34 px.
  3. "Hincha de {equipo}": 16 px, 700, mayúsculas.
  4. **Placa** girada −1,5°, radio 20 px, 4 tornillos (círculos de 10 px en las esquinas):
     - Central: fondo `#FFD100`, borde 4 px `#0B0D12`, texto `#1E4FD8`.
     - Newell's: fondo `#111111`, borde 4 px `#D7263D`, texto blanco, número `#FF3B52`.
     - "LE ROBÉ" 28 px · **N** 112 px (`tabular-nums`) · "MANZANAS DE ROSARIO A" 26 px · escudo rival 40 px + nombre corto del rival 30 px. Todo `Barlow Condensed` 800.
  5. "Conquistaste **M** manzanas en total": 16 px en un panel `rgba(16,19,27,.88)`.
- **Textos EN:** "Le robé N manzanas de Rosario a" → "I stole N Rosario blocks from" · "Conquistaste M manzanas en total" → "You conquered M blocks in total" · "Hincha de X" → "X fan" · "Volver al mapa" → "Back to map" · "Tu perfil" → "Your profile".
