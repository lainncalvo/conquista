# F08 — Encierro

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P1 | Datos | F02 (F07 para probar en el navegador) | 15 min | F13 |

## Objetivo

Si un equipo encierra una zona, toda la zona pasa a su color. Es lo que hace único al juego.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 3, 4 (algoritmo) y 8 (`conquer`).

## Archivos

`supabase/migrations/<timestamp>_enclosure.sql`, `scripts/smoke.mjs`, `src/game/EnclosureBanner.tsx`.
Podés escribir el SQL y el script desde la ola 2. Solo el push espera a que F02 esté aplicada.

## Tareas

1. **Migración** (`npx supabase migration new enclosure`):
   - `create or replace function conquer(...)` igual que en F02, más el paso 5 (encierro, SPEC 4) con la **regla simple**:
     - Celdas vacías adentro → pasan a T (`enclosed`).
     - Celdas del rival adentro conectadas con su base (`seguras(A)`) → no cambian.
     - Celdas del rival adentro **sin** conexión con su base → pasan a T al instante y suman a `enclosed` y `stolen`. (F19 cambia esto por 10 s de gracia.)
     - `threatened = 0`.
   - El Broadcast del final (paso 6b) incluye **todas** las celdas que cambiaron, también las encerradas.
   - **Atajo de rendimiento** (SPEC 4, "Atajo: cuándo correr el encierro"): contar los arcos de celdas propias entre las 8 vecinas de la celda conquistada. Correr los BFS solo si hay 2 o más arcos, o si la celda era del rival. Si no, `enclosed = 0` sin BFS.
   - Reglas del SQL en SPEC 4: `WITH RECURSIVE` con `UNION`, vecinos con coordenadas explícitas, `pg_advisory_xact_lock(hashtext(p_map))`.
   - **Mapa de prueba** `test`, `status = 'hidden'`, grilla sin giro de 10 × 10: `lat0 0`, `lng0 0`, `kx 100000`, `ky 100000`, `angle_deg 0`, `cell_u 100`, `cell_v 100`, `origin_u 0`, `origin_v 0`, `cols 10`, `rows 10`, `view_lat 0.005`, `view_lng 0.005`, `view_zoom 15`.
     Equipos `test_a` (base_lat 0.0045, base_lng 0.0025 → base x 1–3, y 3–5) y `test_b` (base_lat 0.0085, base_lng 0.0085 → base x 7–9, y 7–9). `select seed_map_cells('test', true);`.
   - Función `reset_test_map()`: pone `owner = null` en las celdas no base del mapa `test`. Solo toca ese mapa. `grant execute` a `anon, authenticated`.
   - `npx supabase db push --remote -p "$SUPABASE_DB_PASSWORD" --yes`.
2. **`scripts/smoke.mjs`** (Node + supabase-js, lee `.env.local`):
   - `reset_test_map()`. Login anónimo. Crear perfil. `join_map('test','test_a')`.
   - Conquistar en orden (con `p_expected_owner: null`, son celdas vacías): (4,3), (4,4), (4,5), (5,3), (5,5), (6,3), (6,4). Esto encierra (5,4).
   - `changed`: llamar a `conquer` sobre una celda propia de `test_a` con `p_expected_owner: null` → tiene que devolver `already_yours` o `changed`, nunca `ok`.
   - Verificar: la última conquista devuelve `enclosed >= 1`. La celda (5,4) es de `test_a`.
   - Base a salvo: con un segundo usuario de `test_b`, rodeá con `test_a` celdas de `test_b` **conectadas** con su base y verificá que no cambian. (Si no hay tiempo, saltá esta prueba.)
   - Medir el tiempo de cada RPC. Imprimir el promedio. Avisar si pasa de 500 ms.
   - Atajo: medir en Rosario una conquista de borde (un solo arco) y una que cierra un anillo. La de borde tiene que tardar mucho menos (sin BFS).
   - Correr con `node scripts/smoke.mjs`.
3. **EnclosureBanner:** cuando cambia `event`, mostrar "¡ENCERRASTE N CELDAS!" grande y centrado por 2 s.

## Aceptación

- [ ] `node scripts/smoke.mjs` pasa.
- [ ] En el navegador, en Rosario: encerrar una zona la pinta de una vez en las dos ventanas.
- [ ] Las bases nunca cambian de dueño.
- [ ] Una zona del rival conectada con su base nunca cambia por encierro.

## Plan B

- En el minuto 60 no funciona → BFS en TypeScript en el cliente + RPC `claim_cells(p_map, p_cells jsonb)` (SPEC 4).
- En el minuto 65 tampoco → dejar el juego sin encierro. Avisar a Laín.

## Fuera de alcance

Animación de las celdas encerradas (F13).
