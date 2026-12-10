# F16 — Capa de manzanas de Rosario

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P2 | Juego | F05, F17 (`public/manzanas.geojson`) | 5 min | — |

## Objetivo

Mostrar las manzanas reales de Rosario **debajo** de las celdas, como fondo visual. El juego no cambia.
Hace que el mapa se vea más "Rosario": cada celda tiene su manzana adentro.

## Leé antes

`AGENTS.md`. `SPEC.md` secciones 11 (mapa y estilo) y 15 (datos de manzanas).

## Archivos

Solo un cambio chico en `src/game/GameMap.tsx`. El archivo `public/manzanas.geojson` lo genera F17.

## Por qué no WMS

El servidor de la municipalidad tiene una capa WMS de manzanas, pero no manda CORS. MapLibre usa WebGL y rechaza esas imágenes (verificado el 10/12).
Por eso usamos los polígonos propios que genera F17.

## Tareas

1. Solo si el mapa es `rosario`: fuente GeoJSON `manzanas` con `data: '/manzanas.geojson'`.
2. Dos capas, **debajo** de `cells-fill` (usá el parámetro `beforeId` de `addLayer`), con `minzoom: 13`:
   - `manzanas-fill`: `fill-color: #c9d1e3`, `fill-opacity: 0.07`.
   - `manzanas-line`: `line-color: #8d97ad`, `line-opacity: 0.35`, `line-width: 0.6`.
3. Atribución en la fuente: "Manzanas: Municipalidad de Rosario".
4. Si el archivo no carga: no mostrar nada y loguear un aviso (una sola vez). El juego sigue igual.

## Aceptación

- [ ] Con zoom 13 o más se ven las manzanas dentro de las celdas.
- [ ] Con zoom menor a 13 no se dibujan.
- [ ] La atribución se ve en el mapa.
- [ ] Mantener apretado, arrastrar y hacer zoom siguen igual de fluidos en el celular.

## Fuera de alcance

Usar las manzanas como celdas del juego (versión 2, `SPEC.md` sección 15).
