# F17 — Grilla de Rosario (datos)

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Datos | F01 (`proj4` instalado), F02 (para el push) | 12 min | F05, F07, F16 |

## Objetivo

Generar las celdas jugables de Rosario: una celda por manzana, alineada con las calles, sin río.
También genera el archivo de manzanas que usa F16.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 7 (`maps`, `cells`), 8 (fórmulas y `seed_map_cells`), 10 (datos de Rosario) y 15 (fuente de datos).

## Archivos

`scripts/build-grid.mjs`, `supabase/migrations/<timestamp>_rosario.sql` (generado), `public/manzanas.geojson` (generado).
`scripts/data/` va en `.gitignore` (descarga cruda, ~15 MB).

## Tareas

1. **`scripts/build-grid.mjs`** (Node, `proj4` como devDependency instalada por F01):
   1. Descargar las manzanas por WFS (URL en SPEC 15) a `scripts/data/manzanas.gml`. Si el archivo ya existe, no descargar de nuevo.
   2. Leer cada `<gml:posList>`. Las coordenadas están en `EPSG:22185`. Convertirlas a WGS84 con `proj4`:
      `+proj=tmerc +lat_0=-90 +lon_0=-60 +k=1 +x_0=5500000 +y_0=0 +ellps=WGS84 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs`
   3. Calcular el centroide de cada manzana y su celda `(i, j)` con las fórmulas de SPEC 8 y los parámetros de SPEC 10.
   4. **Máscara:**
      - Una celda es jugable si tiene al menos un centroide de manzana.
      - Rellenar huecos: las celdas vacías que no se conectan con el borde del rectángulo (por celdas vacías, 4 vecinos) también son jugables. Así parques y plazas se juegan y el río queda afuera.
      - Quedarse solo con la componente conexa más grande de celdas jugables.
      - Las 9 celdas de cada base (SPEC 10) son jugables siempre, aunque no tengan manzanas.
   5. **Migración** `supabase/migrations/<timestamp>_rosario.sql` (creala con `npx supabase migration new rosario` y escribí adentro):
      - `insert into maps` y `insert into teams` (SPEC 10), con `crest_url`.
      - `insert into cells (map_id, x, y)` con todas las celdas jugables, en bloques de 500 filas.
      - `select seed_map_cells('rosario', false);` → marca las bases.
   6. **`public/manzanas.geojson`:** las manzanas en WGS84, simplificadas (Douglas–Peucker, tolerancia ~2 m, 6 decimales). Meta: menos de 2 MB.
   7. Imprimir: cantidad de celdas jugables, celdas de las bases y tamaño del GeoJSON.
2. `node scripts/build-grid.mjs`.
3. `npx supabase db push --remote -p "$SUPABASE_DB_PASSWORD" --yes` (después de la migración de F02).

## Aceptación

- [ ] El script imprime entre **5.400 y 5.800** celdas jugables. (Medición previa al evento: 5.569 + celdas forzadas de las bases.)
- [ ] `select count(*) from cells where map_id='rosario'` coincide con el script.
- [ ] Bases: central `x 70–72, y 99–101`; newells `x 86–88, y 67–69`. Las 18 celdas existen con `is_base = true`.
- [ ] No hay celdas sobre el río (verificar en el mapa, con F05).
- [ ] `public/manzanas.geojson` pesa menos de 2 MB.

## Plan B

- El servidor de la municipalidad no responde → reintentar 2 veces. Si sigue caído: `select seed_map_cells('rosario', true);` crea el rectángulo completo (con río). El juego funciona igual. Avisar a Laín.
- El GeoJSON pesa más de 2 MB → subir la tolerancia a 4 m. Si sigue grande, F16 se omite.

## Fuera de alcance

Manzanas reales como celdas (polígonos en lugar de la grilla). Ver SPEC 15.
