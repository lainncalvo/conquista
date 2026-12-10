# AGENTS.md — Brief para el agente

Leé este archivo completo antes de hacer cualquier cosa.

- **Si sos el agente principal:** después leé `SPEC.md`, `PLAN.md` y `features/README.md`.
- **Si te asignaron una feature:** después leé `features/README.md` (reglas al final), tu archivo `features/Fxx-*.md` y las secciones de `SPEC.md` que indica.

## 1. Contexto

- Evento: **Supabase Builder Day Rosario**. Jueves 10/12, build de 17:45 a 19:15 (90 minutos).
- Una sola persona construye: **Laín**. Vos sos uno de sus agentes.
- El proyecto se envía con una URL pública y un repo público de GitHub.
- **Prioridad:** que funcione, que se vea bien y que se entienda rápido. Eso vale más que la cantidad de features.

## 2. Qué construimos (resumen)

**Conquista** (nombre de trabajo): un juego multijugador en tiempo real.
Una ciudad es una grilla de cuadraditos sobre un mapa real. Cada ciudad tiene equipos rivales.
Los jugadores conquistan celdas manteniéndolas apretadas. Si un equipo encierra una zona, la zona pasa a su color.
El primer mapa es **Rosario**: **Rosario Central** contra **Newell's Old Boys**.
Después del evento se agregan mapas de otras ciudades. Por eso el modelo de datos es multi-mapa desde el día 1.

Detalle completo: `SPEC.md`. Tareas: `features/`.

## 3. Reglas obligatorias

1. **Todo el código se escribe durante el evento.** No hay código previo. Estos documentos son solo diseño.
2. **Repo público en GitHub** y **URL pública en Vercel**. Localhost no sirve.
3. **Supabase con 2+ features.** Usamos Auth (anónimo), Database (tablas + RPC) y Realtime.
4. **Nunca subas secretos al repo.** `.env.local` va en `.gitignore`. La contraseña de la base de datos y la `service_role` key nunca van al cliente ni a git. La anon/publishable key sí puede ir al cliente.
5. **Cada subagente trabaja en su worktree y su rama, y entrega un PR.** Solo el agente principal mergea a `main`. Vercel despliega `main` solo.
6. **Cada agente toca solo los archivos de su feature.** Solo la pista Datos crea y aplica migraciones. Ver `features/README.md`.
7. **El tiempo manda.** Cada feature tiene un tiempo estimado. Si te pasás por más de 5 minutos, avisale a Laín y proponé cortar.
8. **No cambies decisiones tomadas** (sección 4) ni los contratos de `SPEC.md` sección 12 sin preguntar.
9. **Todo se crea en el minuto 0:** organización y proyecto de Supabase, repo de GitHub y proyecto de Vercel. Nada antes.
10. **Todo es web mobile:** cada pantalla se prueba en un celular (salvo el modo TV).

## 4. Decisiones tomadas (no re-discutir)

| Tema | Decisión |
|---|---|
| Stack | Vite + React + TypeScript. **MapLibre GL JS** (`maplibre-gl`, sin wrappers de React; Leaflet no puede girar el mapa). `@supabase/supabase-js`. Librería `qrcode` para el QR. `proj4` (dev) para el script de la grilla. F01 instala todo. Nadie más toca `package.json`. |
| Dispositivo | **Siempre celular, mobile first.** Los jugadores entran con un QR desde el celular. Diseñar y probar en 375 × 812 y 360 px de ancho. Botones de 48 px o más, acciones en la mitad de abajo, zonas seguras (notch). Única excepción: el modo TV (F11) para el proyector. |
| Idioma | ES por defecto, EN si el celular está en otro idioma, selector "ES \| EN". Cada componente con su diccionario local `TEXT = { es, en }`. README del repo en inglés (F15). |
| Ruteo | Sin router. Estado en React + query params (`?map=rosario`, `?tv=1`). |
| Hosting | Vercel (sitio estático de Vite). |
| Supabase | **Organización nueva y proyecto nuevo**, creados por F01 en el minuto 0. Región `sa-east-1` (São Paulo). No uses organizaciones ni proyectos existentes. |
| Login | Anónimo (`signInAnonymously`). Después el jugador pone un alias. Sin mail. |
| Límite de logins anónimos | Subirlo a 1000 por hora. En la sala todos comparten una IP. Ver F01. |
| Onboarding | Alias → elegir mapa → elegir equipo → jugar. Ver `SPEC.md` sección 6. |
| Multi-mapa | Tablas `maps` y `teams`. Agregar una ciudad = insertar filas + generar sus celdas. Sin cambiar código. |
| Bases | Una base de 3×3 por equipo, centrada en su estadio. La base no se puede robar. |
| Grilla Rosario | **Una celda por manzana** (131,95 × 134,2 m), girada 12° y alineada con las calles. Solo existen las celdas sobre la ciudad (sin río): ~5.570. La genera F17 con los datos de manzanas de la municipalidad. El mapa se muestra girado (`bearing ≈ 12°`). |
| Mapa base | Esri World Dark Gray (sin API key). **No CARTO** (pide API key). Plan B: OpenStreetMap oscurecido. |
| Lógica del juego | En Postgres. La RPC `conquer` valida, conquista y calcula el encierro. El cliente solo mide cuánto se mantiene apretado. |
| Conquista | **Mantener apretado:** 0,6 s celda vacía, 1 s celda rival. Soltar, arrastrar o pellizcar cancela. Si la celda cambia de dueño mientras apretás, el anillo vuelve a empezar (`p_expected_owner`). Máximo una conquista cada 300 ms por jugador. El encierro solo se calcula cuando puede haber un anillo nuevo (atajo de SPEC 4). |
| Encierro | Celdas vacías adentro: al instante. Islas del rival sin conexión con su base: 10 s para rescatarlas (F19; antes de F19, al instante). Lo conectado con la base nunca se pierde. Reglas completas en `SPEC.md` secciones 3 y 4. |
| Realtime | Las jugadas viajan por **Broadcast desde la base** (`realtime.send` en `conquer`, canales públicos): un mensaje por jugada. Presence para jugadores online. Postgres Changes solo como plan B. Un canal por feature y por mapa (`SPEC.md` sección 5). |
| Flujo de trabajo | Un subagente por feature, en su worktree y rama `fXX-<nombre>`, entrega un PR. El principal revisa, pide prueba a Laín en el celular y mergea. Detalle en `PLAN.md` secciones 3 y 4. |
| Diseño | **Fuente principal: el artifact de Claude Design** "Conquista — Onboarding" (https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2). Para leerlo desde Claude Code: herramientas de artifacts, `list_files` y `read_file` con el slug `d56a767e-29cc-4ce9-bbe6-1b1706e5fa8f` (las pantallas están en `project/*.dc.html`). Si no tenés acceso (por ejemplo, desde OpenCode), usá el backup en `design/` y la Guía visual de F04. |
| Escudos | Imágenes reales de los escudos en `public/escudos/` (vienen de `assets/escudos/`), apuntadas por `teams.crest_url`. Plan B: escudo SVG con colores e iniciales. Ver `SPEC.md` sección 11. |
| Infraestructura | La hace el agente principal por CLI (`gh`, `vercel`, `npx supabase`). Laín solo aprueba en el navegador si hace falta. Plan B: dashboard. |
| SQL | Migraciones en `supabase/migrations/`, creadas con `npx supabase migration new <nombre>` y aplicadas con `npx supabase db push --remote --yes`. Nunca edites una migración ya aplicada: creá una nueva. |

## 5. Decisiones abiertas

- **Nombre final.** Nombre de trabajo: **Conquista** ("Conquistá tu ciudad, cuadra por cuadra"). Está en una sola constante, `APP_NAME` en `src/config.ts`.
- **Lista de otras ciudades.** Laín la define. En v1 solo Rosario está activo.

## 6. Entorno (ya preparado antes del evento)

- macOS. Node v25. npm 11. git con nombre y email configurados.
- `gh`: con sesión en la cuenta `lainncalvo`.
- `vercel`: CLI instalada y con sesión.
- Supabase CLI: **no está instalada globalmente**. Usá siempre `npx supabase ...` (versión 3.6.0). La sesión ya está iniciada.
- **CLI 3.x:** `db push` y `db query` apuntan a la base local por defecto → siempre `--remote`. Los cambios hosteados piden confirmación → siempre `--yes`. Más notas en `PLAN.md` sección 6.
- Guía oficial de la CLI para agentes: `npx supabase skill`. Ayuda de cada comando: `npx supabase <comando> -h`.
- Vite: `create-vite` 9.x acepta `--template react-ts --no-interactive`.
- Homebrew no puede instalar paquetes (Command Line Tools viejas). No uses `brew`.

## 7. Cómo trabajar

1. Pasos chicos. El proyecto siempre tiene que compilar (`npx tsc --noEmit`).
2. Al terminar tu feature: corré su prueba de aceptación, abrí el PR y escribí un resumen de 3 líneas (qué hiciste, cómo probarlo en el celular, qué falta).
3. Si algo falla 2 veces seguidas, usá el plan B de tu feature.
4. Hablale a Laín en español simple: frases cortas, voz activa, una instrucción por frase.
5. Cuando Laín tenga que hacer algo (aprobar en el navegador, pegar un dato), decilo claro y en una sola línea.
6. El agente principal sigue `PLAN.md`: lanza los subagentes, revisa y mergea los PRs, y avisa cuándo enviar el proyecto.

## 8. Archivos de este folder

| Archivo | Para quién | Contenido |
|---|---|---|
| `AGENTS.md` | Todos los agentes | Este brief. |
| `CLAUDE.md` | Claude Code | Importa `AGENTS.md`. |
| `SPEC.md` | Todos los agentes | Producto, reglas, datos, RPC, pantallas y **contratos** (sección 12). |
| `PLAN.md` | Agente principal | Orquestación: cronograma, cómo lanzar subagentes, cómo revisar y mergear PRs, hitos, errores comunes. |
| `features/README.md` | Todos los agentes | Lista de features, prioridades, dependencias, pistas, olas y reglas para subagentes. |
| `features/Fxx-*.md` | El agente asignado | Una feature aislada: archivos, tareas, aceptación, plan B. |
| `assets/escudos/` | F01 | Escudos de Central y Newell's (se copian a `public/escudos/`). |
| `design/` | Agentes de pantallas | **Backup** del diseño. La fuente principal es el artifact de Claude Design (https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2). Usá `design/` solo si no podés leer el artifact. Ver `design/README.md`. |
