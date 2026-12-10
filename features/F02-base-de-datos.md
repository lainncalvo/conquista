# F02 — Base de datos

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Datos | F01 (solo para el push) | 10 min | F17, F04, F05, F07, F08 |

## Objetivo

Todo el esquema en una sola migración: tablas, RLS, funciones y realtime.
Los datos de Rosario (mapa, equipos y celdas) **no** van acá: los genera F17.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 3, 4, 7, 8 y 9.

## Archivos

Solo `supabase/migrations/<timestamp>_schema.sql`.
Te lanzan en el minuto ~6, apenas F01 subió el scaffold. Creá el archivo con `npx supabase migration new schema`.
Si tu `.env.local` todavía no tiene `SUPABASE_PROJECT_REF`, escribí el SQL igual y pedile al principal que te avise cuando el proyecto esté listo para el `db push`.

## Tareas

Escribí la migración con, en este orden:

1. **Tablas** `maps`, `teams`, `profiles`, `memberships`, `cells`, `captures` (SPEC 7).
   - `maps`: todas las columnas de la grilla girada (`lat0`, `lng0`, `kx`, `ky`, `angle_deg`, `cell_u`, `cell_v`, `origin_u`, `origin_v`, `cols`, `rows`, `view_lat`, `view_lng`, `view_zoom`).
   - `maps.status`: check `in ('live','soon','hidden')`.
   - `teams.map_id` y `cells.owner` con FK.
   - `teams.crest_url`: text, puede ser null.
   - `memberships.cells_stolen` y `captures.stolen`: int, default 0 (para el perfil, F18).
   - `memberships.last_conquer_at`: timestamptz null (límite de 300 ms).
   - `cells.threat_team` (FK a teams), `cells.threat_by` (uuid), `cells.threat_until` (timestamptz): todos null. Los usa F19; se crean ya para no tocar la tabla después.
   - `captures.kind`: text, default `'conquer'`, check `in ('conquer','island')`.
   - `profiles.nickname`: check de 3 a 20 caracteres.
   - Índice en `captures (map_id, created_at desc)`.
2. **Vista** `map_scores` (SPEC 7).
3. **RLS** (SPEC 9): activar en todas las tablas. Políticas de SELECT para `anon, authenticated`. En `profiles`: INSERT y UPDATE con `id = auth.uid()`.
4. **Grants:** `grant select` en tablas y vista a `anon, authenticated`. `grant insert, update on profiles to authenticated`.
5. **Funciones** (SPEC 8), todas `security definer` y `set search_path = public`:
   - `cell_of(p_map text, p_lat double precision, p_lng double precision) returns table(i int, j int)` con la fórmula "lat/lng → celda".
   - `seed_map_cells(p_map text, p_full boolean default true) returns int`.
   - `join_map(p_map text, p_team text) returns jsonb`.
   - `conquer(p_map text, p_x int, p_y int, p_expected_owner text) returns jsonb` **sin encierro**. Valida `changed` (el dueño actual tiene que ser `p_expected_owner`, comparando con `is distinct from`). Hace los pasos 1, 2 (solo el bloqueo), 3, 4 y 6 de SPEC 8, con `enclosed = 0` y `threatened = 0`. Ya valida `too_fast` (300 ms) y cuenta `stolen`. F08 la reemplaza después.
   - `reset_map(p_map text) returns void` (SPEC 8): para que Laín limpie el mapa después de las pruebas.
6. **Permisos de funciones** (importante: Postgres da `execute` a `public` por defecto):
   - `revoke execute on function cell_of(text,double precision,double precision), seed_map_cells(text,boolean), reset_map(text) from public, anon, authenticated;`
   - `revoke execute on function join_map(text,text), conquer(text,int,int,text) from public, anon;`
   - `grant execute on function join_map(text,text), conquer(text,int,int,text) to authenticated;`
7. **Realtime:**
   - Al final de `conquer`: `realtime.send(...)` con las celdas cambiadas a `cells:<map>` (evento `cells`) y la fila de `captures` a `feed:<map>` (evento `capture`), con `private => false` (SPEC 5, paso 6b de SPEC 8).
   - Plan B listo: `alter publication supabase_realtime add table cells, captures;`
8. Push: `npx supabase db push --remote -p "$SUPABASE_DB_PASSWORD" --yes`.

## Aceptación

Con `npx supabase db query --remote --read-only "<sql>"`:

- [ ] Las 6 tablas y la vista existen.
- [ ] `select count(*) from pg_publication_tables where pubname='supabase_realtime' and tablename in ('cells','captures')` → 2.
- [ ] Broadcast: con un cliente suscripto a `cells:rosario` (por ejemplo la consola del navegador), una conquista manda un solo mensaje con la celda.
- [ ] Prueba de la fórmula (después de F17): `select * from cell_of('rosario', -32.914, -60.674)` → `(71, 100)`.

Los conteos de celdas de Rosario se verifican en F17.

## Plan B

`db push` falla 2 veces → mostrale el SQL a Laín. Laín lo pega en el SQL Editor del dashboard.
Si la migración falla a la mitad: arreglá el archivo y volvé a pushear. Si quedó aplicada a medias, usá `npx supabase migration repair` (ver `-h`).

## Fuera de alcance

Datos de Rosario (F17). Encierro (F08). Mapas de otras ciudades.
