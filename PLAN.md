# PLAN.md — Orquestación del build (90 minutos)

Este archivo es para el **agente principal** (orquestador, en Claude Code).
Las tareas de cada feature están en `features/Fxx-*.md`. La lista, prioridades y dependencias están en `features/README.md`.

Minuto 0 = 17:45. Envío = minuto ~45. Fin = 19:15 (minuto 90).
**Todo se crea en el minuto 0:** organización y proyecto de Supabase, repo de GitHub y proyecto de Vercel. Nada antes.
**Todo es web mobile:** cada pantalla se prueba en un celular (salvo el modo TV).

## 1. Rol del agente principal

1. Hace F01 (infraestructura) y F03 (núcleo). Sin eso nadie más puede trabajar.
2. **Lanza subagentes**, uno por feature, cada uno en su propio worktree y su propia rama (sección 3).
3. **Revisa y mergea** los PRs en GitHub a medida que las features salen (sección 4). Es el único que mergea a `main`.
4. Coordina con Laín: le avisa qué probar en el celular, cuándo enviar el proyecto y cuándo cortar algo.
5. Controla el tiempo y las prioridades (P0 → P1 → P2).

## 2. Cronograma con subagentes

Máximo **3 subagentes a la vez**, más el principal.

| Ola | Minutos | Principal | Subagente Datos | Subagente Juego | Subagente Pantallas/Sala |
|---|---|---|---|---|---|
| 0 | 0–8 | F01 (pasos 1–3) | — | — | — |
| 1 | 8–18 | F01 (resto) → F03 | F02 → F17 | — | — |
| 2 | 18–34 | Mergear F02, F17, F03. Revisar PRs | F06 | F05 | F04 |
| 3 | 34–47 | Mergear F05, F06, F04 → **ENVIAR** al mergear F07 | F08 | F07 | F09 → F10 |
| 4 | 47–75 | Mergear. Probar con Laín en el celular. README (F15) | F19 | F13 | F11 → F18 |
| 5 | 75–85 | Meta (F15). Mergear | — | F12 → F16 | F14 |
| — | 85–90 | **Congelado.** Último merge antes del minuto 87 | — | — | — |

Reglas del cronograma:

- Un subagente nuevo se lanza **cuando sus dependencias ya están en `main`** (ver `features/README.md`).
- Si un subagente termina antes, el principal le da la siguiente feature de su pista.
- Nunca se lanza una P2 si falta una P0 o una P1.

### Con un solo agente (si los subagentes fallan)

F01 → F02 → F17 → F03 → F05 → F06 → F04 → F07 → **ENVIAR** → F08 → F11 → F19 → F09 → F10 → F18 → F15 → F13 → F12 → F14 → F16.

## 3. Cómo lanzar un subagente

En Claude Code: herramienta `Agent` con `isolation: "worktree"` (el subagente trabaja en una copia del repo, en su propia rama).
Con otra herramienta (por ejemplo OpenCode): Laín abre una sesión en un `git worktree` propio y le pega el mismo brief.

**Brief para cada subagente** (cambiá `FXX`, el archivo y la ruta):

```
Sos un subagente del proyecto Conquista. Tu tarea: features/FXX-<nombre>.md.
Leé AGENTS.md, las reglas al final de features/README.md y tu archivo de feature.
Estás en un worktree. Pasos:
1. git branch -m fXX-<nombre>
2. cp "<ruta del folder principal>/.env.local" .   (nunca lo subas a git)
3. npm ci
4. Si sos de la pista Datos: npx supabase link --project-ref "$SUPABASE_PROJECT_REF"
5. Hacé la feature. Tocá solo los archivos de tu feature.
6. npx tsc --noEmit  y  npm run build  sin errores.
7. git commit -m "FXX: <resumen>"  →  git push -u origin HEAD
8. gh pr create --base main --title "FXX: <nombre>" --body "<qué hiciste, cómo probarlo en el celular, qué falta>"
9. Respondé con: link del PR, cómo probarlo, qué falta. No mergees.
```

## 4. Cómo revisar y mergear un PR

Cuando un subagente entrega su PR:

1. **Archivos:** `gh pr diff <n> --name-only`. Solo pueden aparecer los archivos de esa feature. Si toca otros, pedile al subagente que los saque.
2. **Build:** Vercel crea una preview por PR (aparece en el PR como comentario y en `gh pr checks <n>`). Tiene que estar "Ready".
3. **Aceptación:** probá la lista de la feature en la preview.
   - Pantallas y juego: pedile a Laín que lo pruebe en el celular (link de la preview). Si en 2 minutos no hay respuesta y tu prueba pasó, mergeá igual y avisale.
   - Datos: corré las consultas de aceptación.
4. **Merge:** `gh pr merge <n> --squash --delete-branch`. Después `git pull` en el folder principal.
5. **Producción:** Vercel despliega `main` solo. Confirmá que la URL de producción carga.
6. **Avisar a Laín** en una línea: qué entró y qué probar.

Si hay conflicto (no debería, por las reglas de archivos): pedile al subagente `git fetch origin && git rebase origin/main` y que vuelva a pushear.
Mergeá de a un PR por vez, en el orden de las dependencias.

### Migraciones de base de datos

- **Solo la pista Datos crea migraciones** y corre `npx supabase db push --remote --yes`. Nadie más.
- La pista Datos aplica su migración **apenas la termina** (la base es una sola para todos) y después abre el PR.
- Así las migraciones quedan en orden y no hay dos `db push` a la vez.

## 5. Hitos

| Minuto | Hito | Si no se cumple |
|---|---|---|
| 8 | Repo público con el scaffold + proyecto de Supabase creándose | Plan B de F01 (dashboard). |
| 12 | URL pública en Vercel conectada al repo (F01) | Deploy con `vercel --prod` a mano mientras tanto. |
| 20 | Esquema (F02) y grilla de Rosario (F17) aplicados + núcleo en `main` (F03) | Plan B de F17 (rectángulo completo). Cortar F04 a lo mínimo: alias + equipo en una pantalla. |
| 45 | Conquista en vivo en producción (F07) → **ENVIAR** | Enviar igual con lo que haya funcionando. |
| 60 | Encierro funcionando (F08) | Plan B de F08 (TypeScript). |
| 65 | — | Dejar el juego sin encierro. Seguir con F11. |
| 75 | Modo TV listo (F11) | Usar el juego normal en la pantalla para el pitch. |
| 87 | Último merge | Nada más se despliega. |

## 6. Reglas de tiempo

- Si una feature pasa su tiempo por más de 5 minutos: avisá a Laín y proponé cortar o simplificar.
- Después del minuto 80: solo arreglos chicos y seguros.
- Después del minuto 85: congelado. Solo arreglos críticos.

## 7. Notas de la CLI (verificadas el 10/12)

- Supabase 3.x: `db push` y `db query` apuntan a la base **local** por defecto → siempre `--remote`. Los cambios hosteados piden confirmación → siempre `--yes`. `export SUPABASE_DB_PASSWORD=...` antes de `link` y `db push`. Ayuda: `npx supabase <comando> -h` y `npx supabase skill`.
- Vercel: `vercel git connect` une el proyecto con el repo. Después, cada push a `main` despliega producción y cada PR tiene su preview.
- Las previews de Vercel pueden pedir login de Vercel (protección por defecto). Laín inicia sesión en Vercel en el celular una vez, o el principal comparte la URL de producción después del merge.

## 8. Errores comunes

| Problema | Qué revisar |
|---|---|
| Faltan celdas en el mapa | La API devuelve máximo 1000 filas. Usá `fetchAll`. |
| El mapa base dice "API KEY REQUIRED" | Es CARTO. Usá Esri (SPEC 11). |
| La capa de manzanas no se ve | No uses el WMS de la municipalidad (sin CORS). Usá `public/manzanas.geojson` (F16). |
| La grilla no coincide con las calles | Revisá `bearing = -angle_deg` y las fórmulas de SPEC 8 (signos de seno). |
| Los cambios no llegan en vivo | `realtime.send` con `private => false` y el cliente sin `private: true`. Estado del canal en la consola. Plan B: Postgres Changes (F06). |
| Realtime se atrasa o corta con mucha gente | Límites del plan Free (SPEC 5). Bajá los pulsos (F12) y avisá a Laín (puede pasar a Pro). |
| RPC: permission denied | `grant execute ... to authenticated`. `security definer` y `set search_path = public`. |
| Login anónimo falla en la sala | Límite de logins anónimos por IP (F01). |
| Mantener apretado abre el menú del navegador | CSS `-webkit-touch-callout: none; user-select: none;` y `preventDefault` en `contextmenu`. |
| Mantener apretado no cancela al arrastrar | Cancelar con movimiento > 10 px, segundo dedo o `movestart` (F07). |
| Pantalla blanca en Vercel | Variables `VITE_` cargadas en Production **y** Preview. Redeploy después de cargarlas. |
| El subagente no tiene `.env.local` | Copiarlo del folder principal (brief, paso 2). |
| `db push` no cambia nada | Falta `--remote`. |
| La CLI se queda esperando | Falta `--yes`. |
| `db push` pide contraseña | `SUPABASE_DB_PASSWORD` de `.env.local`, o flag `-p`. |
| Conflicto de git en un PR | Un subagente tocó archivos de otro. Sacar esos cambios o `git rebase origin/main`. |
| Dos migraciones en desorden | Solo la pista Datos crea y aplica migraciones (sección 4). |
