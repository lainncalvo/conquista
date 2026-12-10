# F11 — Modo TV + QR

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 | Sala | F05, F09, F10 | 12 min | pitch y votos |

## Objetivo

Una pantalla para el proyector y para el pitch:

- **De un lado:** un QR grande al link del juego en Vercel, para que la sala entre desde el celular.
- **Del otro lado:** el mapa de Rosario en vivo con la competencia: los cuadrados de cada equipo, el % de cada uno y **cuántas personas están jugando ahora**.

Es la herramienta principal para conseguir jugadores y votos en la sala. Es la única pantalla que no es mobile first.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 6 (modo TV), 11 (mapa y estilo) y 12 (props). La Guía visual de `features/F04-onboarding.md` (colores, tipografía, escudos).

## Archivos

Solo `src/room/TvScreen.tsx`.

## Tareas

1. URL: `?map=rosario&tv=1`. No requiere login (las tablas tienen SELECT para `anon`).
2. Datos: `useCells(mapId)` (ya trae realtime) y `usePresence(mapId)` **sin** `me` (la TV escucha, no cuenta como jugador).
3. Layout para 1920 × 1080, sin scroll, fondo oscuro `#0B0D12`:

   ```
   ┌───────────────┬─────────────────────────────────────────────┐
   │  CONQUISTA    │ [RC] Central 41%  ████████░░░░  38% NOB [NOB]│
   │               │       ● 23 jugando ahora · 12 RC · 11 NOB   │
   │  ┌─────────┐  │                                             │
   │  │   QR    │  │                                             │
   │  │ grande  │  │          MAPA EN VIVO (GameMap,             │
   │  └─────────┘  │          interactive=false, girado)         │
   │               │                                             │
   │ <URL de       │                                ┌──────────┐ │
   │  Vercel>      │                                │  feed    │ │
   │ Escaneá y     │                                └──────────┘ │
   │ elegí equipo  │                                             │
   └───────────────┴─────────────────────────────────────────────┘
        ~30 %                          ~70 %
   ```

   - **Columna del QR (~30 %):**
     - `APP_NAME` arriba.
     - QR grande (mínimo 420 px) con la librería `qrcode` (`toDataURL`, margen blanco, nivel de corrección `M`), a `${location.origin}/?map=${mapId}`. Así, en producción, apunta solo a la URL de Vercel.
     - Debajo: la URL en texto, sin `https://` (por si alguien no puede escanear).
     - "Escaneá y elegí tu equipo".
   - **Columna del mapa (~70 %):**
     - `<GameMap interactive={false} />` con la vista completa del mapa (`view_*`), girada igual que el juego.
     - Arriba, flotando sobre el mapa: marcador grande con escudos (`<Shield size={64} />`), % de cada equipo y una barra con los dos %.
     - Debajo del marcador: "● N jugando ahora", y cuántos de cada equipo (`byTeam` de `usePresence`), con los colores de cada equipo.
     - Abajo a la derecha, flotando: `<Feed variant="tv" limit={5} />`.
4. Textos grandes y alto contraste: se lee desde el fondo de la sala.
5. El cursor del mouse se oculta después de 3 s sin moverse.
6. **Islas en peligro (para F19):** un timer simple cada 1 s. Si alguna celda de `cells` tiene `threat_until` vencido (`<= now`), llamá una vez a `supabase.rpc('resolve_threats', { p_map: mapId })`. No llames de nuevo hasta que la respuesta vuelva. Ignorá los errores. Antes de F19 ninguna celda tiene `threat_until`, así que el timer nunca llama. Así la TV resuelve las islas aunque nadie juegue.

## Aceptación

- [ ] Se ve bien en una pantalla de 1920 × 1080 (probá con la ventana del navegador maximizada, y también en 1280 × 720).
- [ ] El QR abre el juego en un celular y apunta a la URL de producción.
- [ ] Una conquista desde un celular aparece en la TV en menos de 1 s.
- [ ] "N jugando ahora" sube cuando alguien entra al juego desde el celular y baja cuando sale (en ~30 s).
- [ ] La TV no suma como jugador.
- [ ] `npx tsc --noEmit` sin errores.

## Fuera de alcance

Controles en la TV. Sonido.

## Diseño de referencia

Pantalla "6 · Modo TV" en Claude Design: https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2#artboard-TV
Mismo sistema visual que el onboarding (Guía visual de `features/F04-onboarding.md`). Medidas para 1920 × 1080:

- **Columna QR:** 576 px, padding 64/56 px, todo centrado, borde derecho 1 px `#1F2430`. `APP_NAME` en `Barlow Condensed` 800, 104 px. Tagline 28 px `#C9CED8`. QR de 448 px sobre blanco, radio 28 px. URL 40 px (700). "Escaneá y elegí tu equipo": `Barlow Condensed` 800, 36 px, amarillo `#FFD166`, con ícono de celular.
- **Marcador:** panel `rgba(16,19,27,0.9)`, radio 20 px, a 32 px de los bordes del mapa. Escudos de 64 px, nombre 40 px, % en 64 px (`Barlow Condensed` 800, `tabular-nums`, un decimal con coma: "26,9%"), barra de 18 px. Debajo: "● N jugando ahora · 12 RC · 11 NOB" en 28 px. Para leer bien sobre el panel oscuro, los textos por equipo van en tonos claros: Central `#8FB0FF`, Newell's `#FF7A8A`.
- **Feed:** panel de 540 px abajo a la derecha. Título "Últimas jugadas" 18 px en mayúsculas `#A3ABBA`. 5 filas de 24 px: cuadradito del color del equipo, **alias** + acción, tiempo en 20 px `#A3ABBA`. Atribución de Esri abajo (13 px).
- **Mapa:** vista completa de la ciudad, girada como el juego. Encuadrá para que el marcador no tape celdas (en el diseño, la ciudad empieza unos 200 px abajo del borde).
- El QR del diseño lleva un texto de ejemplo. En la app, el QR apunta a `${location.origin}/?map=${mapId}` (tarea 3).
