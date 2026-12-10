# SPEC.md — Conquista

> `APP_NAME = "Conquista"` es un nombre de trabajo. Tagline: "Conquistá tu ciudad, cuadra por cuadra."
> Este archivo es la **referencia** (qué y cómo). Las tareas están en `features/`.

## 1. La idea en una frase

Una ciudad es un mapa de cuadraditos: **una celda por manzana**, alineada con las calles. Cada ciudad tiene equipos rivales.
Cada jugador conquista celdas manteniéndolas apretadas. Si tu equipo encierra una zona, la zona pasa a tu color.
Primer mapa: **Rosario**, **Rosario Central** contra **Newell's Old Boys**.

## 2. Objetivos del producto

| Objetivo | Cómo lo cumplimos |
|---|---|
| Funciona siempre | Núcleo simple. Postgres es el único árbitro. Recarga de respaldo si se pierde un evento realtime. |
| Dan ganas de mostrarlo | El clásico rosarino genera emoción. Cada celda es una cuadra real: "conquisté mi cuadra". |
| Se entiende en segundos | Un mapa partido en azul contra rojo. Mantené apretada una cuadra y es tuya. |

El juego es multijugador: cuanta más gente juega, mejor se pone.

## 3. Reglas del juego

1. Entrás. Ponés un alias. Elegís un mapa. Elegís un equipo de ese mapa.
2. **Tu equipo es fijo en ese mapa.** No podés cambiar de equipo.
3. Cada equipo empieza con una **base** de 3 × 3 celdas en su estadio. La base no se puede robar.
4. Solo podés conquistar una celda **pegada** (arriba, abajo, izquierda o derecha) a una celda de tu equipo.
5. **Conquistar = mantener apretado.** Apoyás el dedo sobre la celda y un anillo se llena:
   - Celda vacía: **0,6 s**. Celda del rival: **1 s**.
   - Si mientras apretás la celda cambia de dueño (otro jugador la conquistó), el anillo vuelve a empezar con el tiempo nuevo.
   - Si soltás antes, movés el dedo más de 10 px, o ponés un segundo dedo (zoom), se cancela. Así arrastrar y hacer zoom siguen funcionando.
   - El servidor acepta como máximo una conquista cada 300 ms por jugador (contra autoclickers).
6. **Encierro de celdas vacías:** si tu equipo cierra un anillo, las celdas **vacías** de adentro pasan a tu color al instante.
7. **Islas del rival: 10 segundos para rescatarlas.** Si tu anillo deja adentro celdas del rival que **no están conectadas con su base**, esa isla queda **en peligro**:
   - Se ve con el borde de tu color y una cuenta regresiva de 10 s.
   - Si en esos 10 s el rival la vuelve a conectar con su base (por ejemplo, robando una celda del anillo), se salva.
   - Si no, toda la isla pasa a tu equipo y cuenta como robo.
8. **Lo conectado con la base está a salvo:** una zona conectada con su base (por celdas propias, 4 direcciones) nunca se pierde por encierro. Las bases nunca cambian de dueño.
9. Solo existen las celdas jugables (sobre la ciudad). El río y las zonas sin manzanas no tienen celdas.
10. Las conexiones siempre son en 4 direcciones (arriba, abajo, izquierda, derecha). Un anillo en diagonal ("escalera") igual cierra, porque nada pasa en diagonal.
11. El marcador muestra el % de celdas de cada equipo. No hay fin de partida en v1. Laín puede reiniciar el mapa con `reset_map` (sección 8).

## 4. Algoritmo del encierro

Equipo T acaba de conquistar una celda en el mapa M. Una celda que **no existe** en `cells` cuenta como "afuera".

```
semillas = celdas de M que NO son de T
           y que tienen al menos un vecino (4 direcciones) que NO existe
           (borde del rectángulo, río o zona sin manzanas)

afuera = BFS (4 vecinos) desde las semillas,
         avanzando solo por celdas existentes que NO son de T

adentro = celdas de M que NO son de T y NO están en "afuera"

para cada otro equipo A:
    seguras(A) = BFS (4 vecinos) desde la base de A, avanzando solo por celdas de A

para cada celda c en "adentro":
    si c está vacía:                         c pasa a T al instante      → enclosed += 1
    si c es de A y está en seguras(A):       no pasa nada (conectada con su base)
    si c es de A y NO está en seguras(A):    isla en peligro:
                                             threat_team = T, threat_by = usuario,
                                             threat_until = now() + 10 s
                                             (si ya tenía amenaza, no se cambia)  → threatened += 1
```

### Resolución de islas (`resolve_threats`, a los 10 s)

```
para cada celda c con threat_until <= now():
    A = dueño actual de c;  T = threat_team
    si c ya es de T, o A está en seguras(A),
       o c es alcanzable desde "afuera" sin pasar por celdas de T:
        borrar la amenaza                     (la isla se rescató o el anillo se rompió)
    si no:
        c pasa a T, borrar la amenaza         → suma a cells_conquered y cells_stolen de threat_by
```

Quién llama a `resolve_threats`: (1) `conquer`, al principio de cada jugada; (2) cualquier cliente o la TV, cuando su cuenta regresiva llega a 0. Es idempotente: si dos la llaman a la vez, el bloqueo del mapa las ordena.

Plan simple (F08, antes de F19): las islas del rival pasan a T **al instante** (sin los 10 s). Las zonas conectadas con la base siguen a salvo.

### Atajo: cuándo correr el encierro (rendimiento)

Todas las jugadas de un mapa pasan de a una por el bloqueo. Si cada jugada corre los BFS (~50–150 ms), el mapa aguanta solo ~10 jugadas por segundo y con la sala jugando se forma fila. Por eso, `conquer` corre el encierro **solo si puede haber un anillo nuevo**:

```
vecinas8 = las 8 celdas alrededor de c, en orden circular: N, NE, E, SE, S, SO, O, NO
           (una celda que no existe cuenta como "no es de T")
arcos    = cantidad de tramos seguidos de celdas de T en ese círculo

correr el encierro si:   arcos >= 2                 (c une dos partes de tu territorio: puede cerrar un anillo)
                    o:   c era del rival            (robar puede cortar al rival de su base)
si no:                   enclosed = 0, threatened = 0 (la jugada dura ~5 ms)
```

La mayoría de las jugadas son "avanzar el borde" (un solo arco) y saltean los BFS. El atajo es conservador: puede correr el encierro de más, nunca de menos.

Implementación en SQL:

- Usá `WITH RECURSIVE` con `UNION` (no `UNION ALL`). Así no se repiten celdas.
- Semillas: `not exists` sobre cada uno de los 4 vecinos.
- Uní vecinos con coordenadas explícitas: `(x+1,y)`, `(x-1,y)`, `(x,y+1)`, `(x,y-1)`. Usá la PK `(map_id, x, y)`. **No** uses `abs(x1-x2)+abs(y1-y2)=1`, porque es muy lento.
- Tomá `pg_advisory_xact_lock(hashtext(p_map))` al inicio. Así dos jugadas del mismo mapa no corren el encierro al mismo tiempo.
- Rosario tiene ~5.600 celdas. Los BFS tienen que tardar menos de 150 ms en total.

Plan B (si el SQL falla): hacé los BFS en TypeScript en el cliente con el estado local. Después llamá a `claim_cells(p_map, p_cells jsonb)`. Esa RPC pone las celdas al equipo del usuario, excepto las bases.

## 5. Arquitectura

```
Navegador (Vite + React + TS + MapLibre GL)  ── servido por ──►  Vercel
   │
   ├─ Supabase Auth ........ login anónimo
   ├─ Supabase Database .... tablas + RPC (join_map, conquer)
   └─ Supabase Realtime .... Broadcast (desde la base y entre clientes), Presence
```

Un canal realtime por feature y por mapa. Así cada feature es independiente:

| Canal | Tipo | Feature |
|---|---|---|
| `cells:<map_id>` | **Broadcast desde la base**, evento `cells`: `{ cells: [{x, y, owner, threat_team, threat_until}], refetch?: true }` | F06 |
| `feed:<map_id>` | **Broadcast desde la base**, evento `capture`: una fila de `captures` | F09 |
| `presence:<map_id>` | Presence | F10 |
| `pulse:<map_id>` | Broadcast entre clientes, evento `tap` | F12 |

### Por qué Broadcast desde la base y no Postgres Changes

- Postgres Changes revisa la RLS **una vez por cada suscriptor** y por cada fila, en un solo hilo. Un encierro de 300 celdas con 50 jugadores = 15.000 revisiones: el mapa se atrasa segundos.
- Broadcast desde la base manda **un solo mensaje por jugada** con todas las celdas que cambiaron, y Supabase lo reparte a todos.
- `conquer` y `resolve_threats` terminan con:
  `perform realtime.send(payload => <jsonb>, event => 'cells', topic => 'cells:' || p_map, private => false);`
  y, si insertaron en `captures`, otro `realtime.send(..., event => 'capture', topic => 'feed:' || p_map, private => false)`.
- `private => false` = canal público: cualquiera se suscribe sin login (la TV también). El cliente se suscribe con `supabase.channel('cells:rosario').on('broadcast', { event: 'cells' }, ...)`, sin `private: true`.
- Si una jugada cambia más de 3.000 celdas, mandar `{ refetch: true }` en vez de la lista (límite de 256 KB por mensaje en el plan Free).
- **Plan B:** si los mensajes no llegan, volver a Postgres Changes (las tablas ya están en la publicación `supabase_realtime`) y avisar a Laín.

### Límites de Realtime (verificados el 10/12)

| | Free | Pro |
|---|---|---|
| Conexiones simultáneas | 200 | 10.000 |
| Mensajes por segundo | 100 | 2.500 |
| Mensajes de Presence por segundo | 20 | 1.000 |
| Tamaño de un Broadcast | 256 KB | 3.000 KB |

La documentación no aclara si un mensaje repartido a 50 clientes cuenta como 1 o como 50. Si cuenta 50 veces, el plan Free se queda corto con la sala entera jugando. Por eso: un solo mensaje por jugada, pulsos (F12) limitados, y la recarga cada 15 s como red de seguridad.

**Límite de la API:** cada consulta devuelve como máximo 1000 filas. Rosario tiene ~5.600 celdas. Siempre usá `fetchAll` (`src/lib/fetchAll.ts`, paginado con `.range()`).

## 6. Pantallas y flujo

```
[Inicio] → [Alias] → [Elegir mapa] → [Elegir equipo] → [Juego]
                                            ↑ se saltea si ya tenés equipo en ese mapa
```

1. **Inicio.** `APP_NAME`, tagline y botón "Jugar". Al tocar: `signInAnonymously()` si no hay sesión.
2. **Alias.** Solo si el usuario no tiene fila en `profiles`. Campo de 3 a 20 caracteres. Botón "Seguir".
3. **Elegir mapa.** Una tarjeta por fila de `maps` con `status` `live` o `soon`, ordenadas por `sort`.
   - Arriba, grande: vista previa con el mapa real y los cuadrados en vivo (F14, mismo estilo que el juego).
   - Abajo, chico: los escudos de los equipos y el % de cada uno.
   - F14: "N jugando ahora" (Presence).
   - `status = 'soon'`: tarjeta gris con "Próximamente". No se puede tocar.
4. **Elegir equipo.** Solo si no tenés `membership` en ese mapa. Escudos grandes, uno por equipo.
   Aviso: "Tu equipo es para siempre en este mapa." Al tocar: RPC `join_map`.
5. **Juego.**
   - Mapa a pantalla completa, **girado** para que las calles y la grilla queden derechas (SPEC 11).
   - Barra arriba: escudo + % de cada equipo, jugadores online, botón para volver a mapas y **botón de perfil** (abre F18: tu escudo en grande, tu alias y "Le robé N manzanas de Rosario a [rival]", con el tema de tu equipo).
   - Feed abajo: las últimas jugadas.
   - Feedback al mantener apretado: un anillo se llena en la celda, vibración corta al empezar y al conquistar.
   - Isla en peligro (F19): banner con cuenta regresiva. A la víctima: "¡Tu isla está rodeada! 10 s para rescatarla". Al atacante: "¡Rodeaste una isla de Central!".
   - Encierro: mensaje grande "¡ENCERRASTE N CELDAS!" por 2 segundos.
   - Ataque de otro jugador (F12): pulso del color del atacante en esa celda.
   - Para tocar con precisión hace falta zoom ~15. Al entrar al juego, el mapa abre centrado en tu base con zoom 14,5.
6. **Modo TV** (`?map=rosario&tv=1`). Sin login. Para el proyector de la sala y el pitch (la única pantalla que no es mobile first).
   - Un costado (~30 %): QR grande al juego en Vercel (`?map=rosario`), la URL en texto y "Escaneá y elegí tu equipo".
   - El otro costado (~70 %): el mapa en vivo sin interacción, con el marcador grande, "N jugando ahora" (total y por equipo) y el feed. Detalle en F11.

**Idioma (ES / EN):** español por defecto; si `navigator.language` no empieza con `es`, inglés. Selector "ES | EN" en Inicio, guardado en `localStorage` (`lang`). Todo texto visible sale de un diccionario `es`/`en` (textos en la Guía visual de F04). `APP_NAME`, clubes y ciudades no se traducen. Sirve para la ronda global.

Query params:

- `?map=rosario`: después del login, va directo a ese mapa.
- `?tv=1`: modo TV (requiere `map`).

## 7. Modelo de datos

Todos los IDs de mapa y equipo son `text` legibles (`'rosario'`, `'central'`, `'newells'`).

### `maps`

La grilla de cada mapa se define en metros, en un marco local girado. Fórmulas en la sección 8.

| Columna | Tipo | Nota |
|---|---|---|
| id | text PK | `'rosario'` |
| name | text | `'Rosario'` |
| country | text | `'Argentina'` |
| status | text | `'live'` (jugable), `'soon'` (Próximamente) o `'hidden'` (pruebas, no se muestra) |
| lat0, lng0 | double precision | origen del marco local |
| kx, ky | double precision | metros por grado de longitud y de latitud en `lat0` |
| angle_deg | double precision | giro de la grilla (antihorario, en grados). La vista usa `bearing = -angle_deg`. |
| cell_u, cell_v | double precision | tamaño de celda en metros (ancho, alto) |
| origin_u, origin_v | double precision | esquina de la celda (0, 0), en metros del marco girado |
| cols, rows | int | tamaño del rectángulo de la grilla |
| view_lat, view_lng, view_zoom | double precision | vista inicial del mapa completo |
| sort | int | orden en la pantalla |

### `teams`

| Columna | Tipo | Nota |
|---|---|---|
| id | text PK | `'central'` |
| map_id | text FK → maps | |
| name | text | `'Rosario Central'` |
| initials | text | `'RC'` (para el escudo) |
| color_primary | text | relleno de celdas y escudo |
| color_secondary | text | borde y detalle del escudo |
| crest_url | text null | imagen del escudo (`/escudos/central.svg`). Null → escudo SVG con iniciales. |
| base_lat, base_lng | double precision | centro de la base |
| sort | int | |

### `profiles`

| Columna | Tipo | Nota |
|---|---|---|
| id | uuid PK | = `auth.users.id` |
| nickname | text | 3 a 20 caracteres |
| created_at | timestamptz | default `now()` |

### `memberships`

| Columna | Tipo | Nota |
|---|---|---|
| user_id | uuid | FK → profiles |
| map_id | text | FK → maps |
| team_id | text | FK → teams |
| cells_conquered | int | default 0. Total de celdas ganadas (conquista + encierro). |
| cells_stolen | int | default 0. Celdas ganadas que eran de **otro equipo** (conquista + islas). Lo muestra el perfil (F18). |
| last_conquer_at | timestamptz null | para el límite de una conquista cada 300 ms |
| created_at | timestamptz | |
| PK | (user_id, map_id) | un equipo por mapa |

### `cells`

**Solo existen las celdas jugables.** Las celdas sobre el río o sin manzanas no tienen fila.

| Columna | Tipo | Nota |
|---|---|---|
| map_id | text | FK → maps |
| x | int | columna `i`, 0..cols-1 (crece hacia el "este" de la grilla) |
| y | int | fila `j`, 0..rows-1 (crece hacia el "norte" de la grilla) |
| owner | text null | FK → teams |
| is_base | bool | default false |
| updated_by | uuid null | |
| updated_at | timestamptz | |
| threat_team | text null | FK → teams. Equipo que rodeó esta celda (isla en peligro, F19). |
| threat_by | uuid null | jugador que cerró el anillo (se lleva el robo) |
| threat_until | timestamptz null | fin de la cuenta regresiva (now() + 10 s) |
| PK | (map_id, x, y) | |

### `captures` (feed)

| Columna | Tipo | Nota |
|---|---|---|
| id | bigint identity PK | |
| map_id, team_id | text | |
| user_id | uuid | |
| nickname | text | copia, para no hacer join |
| x, y | int | |
| enclosed | int | celdas ganadas por encierro |
| stolen | int | celdas de otro equipo ganadas en esta jugada |
| kind | text | `'conquer'` (jugada normal) o `'island'` (isla ganada a los 10 s). Default `'conquer'`. |
| created_at | timestamptz | |

### Vista `map_scores`

`select map_id, owner as team_id, count(*) as cells from cells where owner is not null group by 1, 2`.
Grant select a `anon` y `authenticated`. La usa la pantalla de mapas. El total de celdas de un mapa es `count(*)` de `cells`.

## 8. Funciones (RPC) y fórmulas

Todas `security definer`, con `set search_path = public`.
Postgres da `execute` a `public` por defecto: revocalo y dale `execute` solo a quien corresponde (ver F02).

### Fórmulas de la grilla (iguales en SQL, TypeScript y el script de F17)

```
θ = angle_deg · π / 180

lat/lng → celda:
  x = (lng - lng0) · kx            y = (lat - lat0) · ky
  u =  x·cos θ + y·sin θ           v = -x·sin θ + y·cos θ
  i = floor((u - origin_u) / cell_u)
  j = floor((v - origin_v) / cell_v)

esquina (u, v) → lat/lng:
  x = u·cos θ - v·sin θ            y = u·sin θ + v·cos θ
  lng = lng0 + x / kx              lat = lat0 + y / ky

celda (i, j) = polígono con esquinas
  (origin_u + i·cell_u,       origin_v + j·cell_v)
  (origin_u + (i+1)·cell_u,   origin_v + j·cell_v)
  (origin_u + (i+1)·cell_u,   origin_v + (j+1)·cell_v)
  (origin_u + i·cell_u,       origin_v + (j+1)·cell_v)
```

### `join_map(p_map text, p_team text) → jsonb`

- Error si no hay `auth.uid()`, si no hay perfil, o si el equipo no es de ese mapa.
- Si ya tiene membership en ese mapa: devuelve la existente (no cambia de equipo).
- Devuelve `{ ok: true, team_id }` o `{ ok: false, error }`.

### `conquer(p_map text, p_x int, p_y int, p_expected_owner text) → jsonb`

`p_expected_owner` = el dueño que tenía la celda cuando el jugador empezó a apretar (`null` si estaba vacía).

1. Lee el equipo del usuario en `memberships`. Si no hay: error `not_member`.
2. `pg_advisory_xact_lock(hashtext(p_map))`. Después, si existe alguna amenaza vencida en el mapa (consulta rápida con `exists`), `resolve_threats(p_map)` (F19; antes de F19 este paso no existe).
3. Valida: la celda existe (`not_found`), no es base (`is_base`), no es del mismo equipo (`already_yours`), **el dueño actual es `p_expected_owner`** (`changed`: alguien la conquistó mientras apretabas; usá `is distinct from` para comparar con null), tiene un vecino de su equipo (`not_adjacent`), y pasaron 300 ms desde `last_conquer_at` (`too_fast`).
4. Guarda el dueño anterior. Actualiza `owner`, `updated_by`, `updated_at`, y borra la amenaza de esa celda si tenía. Si el dueño anterior era otro equipo: `stolen = 1`.
5. Corre el encierro (sección 4) **solo si el atajo lo pide** ("Atajo: cuándo correr el encierro"). **F02 lo omite (`enclosed = 0`). F08 lo agrega (islas al instante) con el atajo. F19 cambia las islas a 10 s.**
6. Suma `1 + enclosed` a `memberships.cells_conquered` y `stolen` a `memberships.cells_stolen`. Actualiza `last_conquer_at`. Inserta en `captures` (con `enclosed` y `stolen`).
6b. Manda por Broadcast todas las celdas que cambiaron (la conquistada, las encerradas y las amenazadas) a `cells:<map>`, y la fila nueva de `captures` a `feed:<map>` (sección 5).
7. Devuelve `{ ok: true, enclosed, stolen, threatened }` o `{ ok: false, error }`.

Nota: el cliente mide cuánto tiempo se mantiene apretado. El servidor solo valida las reglas y el límite de 300 ms.

### `resolve_threats(p_map text) → jsonb` (F19)

- Toma el mismo bloqueo del mapa y aplica "Resolución de islas" (sección 4).
- Manda por Broadcast las celdas que cambiaron (ganadas o con la amenaza borrada) y las filas nuevas de `captures` (sección 5).
- Por cada isla ganada: inserta una fila en `captures` con `kind = 'island'`, `enclosed` y `stolen` = tamaño de la isla, a nombre de `threat_by`.
- Devuelve `{ ok: true, flipped, cleared }`. `grant execute` a `anon, authenticated` (la TV también la llama). Solo resuelve amenazas vencidas: no permite hacer otra cosa.

### `reset_map(p_map text) → void` (solo Laín)

- Pone `owner = null` en las celdas que no son base, borra amenazas, borra `captures` del mapa y pone en 0 los contadores de `memberships` del mapa.
- **Sin grant** a `anon` ni `authenticated`. Laín la corre con `npx supabase db query --remote "select reset_map('rosario')"`, por ejemplo después de las pruebas y antes de que juegue la sala.

### `cell_of(p_map text, p_lat double precision, p_lng double precision) → table(i int, j int)`

Aplica la fórmula "lat/lng → celda". La usa `seed_map_cells`.

### `seed_map_cells(p_map text, p_full boolean default true) → int`

- Si `p_full`: crea las `cols × rows` celdas del rectángulo (si no existen). Para mapas sin máscara (pruebas, ciudades nuevas sin datos de manzanas).
- Siempre: para cada equipo del mapa, calcula la celda de `base_lat, base_lng` con `cell_of` y marca un 3 × 3 alrededor con `owner = team` e `is_base = true`. Si alguna de esas celdas no existe, la crea.
- Devuelve la cantidad de celdas creadas. No se expone al cliente.

Rosario usa `seed_map_cells('rosario', false)`: las celdas vienen de la máscara de F17.

## 9. Seguridad (RLS)

Activar RLS en todas las tablas.

| Tabla | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| maps, teams | anon + authenticated | nadie |
| cells, captures | anon + authenticated | nadie (solo vía RPC) |
| profiles | anon + authenticated | INSERT/UPDATE: solo la propia fila (`id = auth.uid()`) |
| memberships | anon + authenticated | nadie (solo vía `join_map`) |

Realtime: los cambios viajan por Broadcast desde la base, en canales públicos (sección 5). Igual agregá `cells` y `captures` a la publicación `supabase_realtime`: es el plan B.
Auth: **anonymous sign-ins** activado y límite de logins anónimos en 1000 por hora (F01).

## 10. Datos de Rosario

Medidos el 10/12 con las 8.568 manzanas de la municipalidad: las calles del centro están giradas **12°** y una cuadra (manzana + calle) mide **131,95 × 134,2 m**. Los bordes de las celdas caen sobre las calles.

`maps`:

| Campo | Valor |
|---|---|
| id / name / country / status / sort | `rosario` / `Rosario` / `Argentina` / `live` / 1 |
| lat0, lng0 | -32.95, -60.67 |
| kx, ky | 93413.68, 110574 |
| angle_deg | -11.99 |
| cell_u, cell_v | 131.95, 134.2 |
| origin_u, origin_v | -10629.03, -9615.74 |
| cols, rows | 129, 133 |
| view_lat, view_lng, view_zoom | -32.95, -60.665, 11.6 |

`teams`:

| id | map_id | name | initials | color_primary | color_secondary | crest_url | base_lat | base_lng | sort |
|---|---|---|---|---|---|---|---|---|---|
| central | rosario | Rosario Central | RC | #1E4FD8 | #FFD100 | /escudos/central.svg | -32.914 | -60.674 | 1 |
| newells | rosario | Newell's Old Boys | NOB | #D7263D | #111111 | /escudos/newells.svg | -32.956 | -60.661 | 2 |

Bases (Gigante de Arroyito y Coloso Marcelo Bielsa). Valores esperados:

- Central: centro (x=71, y=100). Base x 70–72, y 99–101. (Junto al río: 8 de sus 9 celdas no tienen manzanas y se fuerzan como jugables.)
- Newell's: centro (x=87, y=68). Base x 86–88, y 67–69.

Celdas jugables esperadas: ~5.570 (medición previa: 5.569 + las celdas forzadas de las bases).
Las coordenadas de los estadios son aproximadas. **Verificá en el mapa** que cada base cae sobre su estadio.

La alineación es casi perfecta en el centro y el sur. Algunas zonas (por ejemplo el noroeste) tienen calles en otra dirección: ahí la grilla queda cruzada. Es aceptable en v1.

## 11. Mapa y estilo

- **MapLibre GL JS** (`maplibre-gl`). No Leaflet: Leaflet no puede girar el mapa.
- Vista: `bearing = -angle_deg` (≈ 12°) → calles y grilla derechas en pantalla. `maxPitch: 0`.
  Desactivá la rotación del usuario: `dragRotate.disable()`, `touchZoomRotate.disableRotation()`, `keyboard.disableRotation()`. Desactivá `doubleClickZoom`.
- `maxBounds`: el rectángulo de las celdas existentes + 10 %.
- Mapa base: fuente raster **Esri World Dark Gray Base**, sin API key:
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`
  - `tileSize: 256`, `maxzoom: 16` (Esri no tiene detalle después de zoom 16; MapLibre agranda).
  - Atribución: "Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors".
  - **No usar CARTO `dark_all`:** ahora pide API key y las imágenes salen con la marca "API KEY REQUIRED" (verificado el 10/12).
- Plan B del mapa base: OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, atribución "© OpenStreetMap contributors"), oscurecido con la pintura raster de MapLibre: `raster-brightness-min: 0.9`, `raster-brightness-max: 0.15`, `raster-saturation: -0.8` (invierte el brillo; ajustá mirando). Si Esri da más de 5 errores de carga, cambiá al plan B.
- **Celdas:** una fuente GeoJSON armada en el cliente con `cellPolygon` (una feature por celda, `id` numérico, propiedades `x`, `y`). El color va por **feature-state** (`owner`, `base`, `progress`, `pulse`), no con `setData`.
  - Capa `cells-fill`: color `color_primary` del dueño; opacidad 0 si vacía, 0.55 si tiene dueño, 0.85 si es base. Con `progress` > 0 la opacidad sube según el progreso.
  - Capa `cells-line`: borde `color_secondary` del dueño (opacidad 0.8); celdas vacías gris (#9aa3b5, opacidad 0.18). Ancho según zoom: 0.3 en zoom 11, 1 en zoom 15.
- **Mantener apretado:** escuchar `mousedown` y `touchstart` sobre `cells-fill` (leer `x`, `y` de la feature) → `onCellPress(x, y, 'start')`. Cancelar (`onCellPress(x, y, 'cancel')`) con `mouseup`/`touchend` antes de tiempo, movimiento de más de 10 px, un segundo dedo o `movestart` del mapa.
  Evitá el menú del navegador al mantener apretado: CSS `-webkit-touch-callout: none; user-select: none;` y `preventDefault` en `contextmenu`.
- **Islas en peligro (F19):** celdas con `threat_team` → borde grueso del color del equipo que rodea (feature-state `threat`), con opacidad que late.
- Opcional (F16): capa vectorial con las manzanas reales (`public/manzanas.geojson`), debajo de las celdas, desde zoom 13.
- **No se puede usar el WMS de la municipalidad en MapLibre:** su servidor no manda CORS y WebGL rechaza esas imágenes (verificado el 10/12).

Escudo (`Shield`): siempre ocupa un cuadrado de `size × size`.
- Si `team.crest_url` existe: `<img>` con `object-fit: contain` (el escudo de Central es alto: 512 × 916) y `alt` con el nombre del equipo.
- Si no hay `crest_url`, o la imagen da error (`onError`): SVG de un escudo con `color_primary` de fondo, borde `color_secondary` e `initials` en el centro.

Imágenes de los escudos: `assets/escudos/central.svg` y `assets/escudos/newells.svg`. F01 las copia a `public/escudos/`.
Fuente: Wikimedia Commons ("Escudo del Club Atlético Rosario Central.svg" y "Escudo del Club Atlético Newell's Old Boys de Rosario.svg", diseño 2015). Licencia: dominio público por derechos de autor, **pero son marcas registradas** de los clubes. Uso decidido por Laín para la demo del evento.

## 12. Contratos compartidos

F03 crea estos archivos (o stubs con estas props). Las otras features los implementan **sin cambiar las firmas**.
Si una firma tiene que cambiar, solo la cambia el agente principal.

### Tipos (`src/types.ts`)

```ts
type MapRow = { id: string; name: string; country: string; status: 'live' | 'soon' | 'hidden';
  lat0: number; lng0: number; kx: number; ky: number; angle_deg: number;
  cell_u: number; cell_v: number; origin_u: number; origin_v: number; cols: number; rows: number;
  view_lat: number; view_lng: number; view_zoom: number; sort: number };
type Team = { id: string; map_id: string; name: string; initials: string;
  color_primary: string; color_secondary: string; crest_url: string | null; base_lat: number; base_lng: number; sort: number };
type Cell = { map_id: string; x: number; y: number; owner: string | null; is_base: boolean;
  threat_team: string | null; threat_until: string | null };
type Capture = { id: number; map_id: string; team_id: string; nickname: string;
  x: number; y: number; enclosed: number; stolen: number; kind: 'conquer' | 'island'; created_at: string };
type ConquerResult = { ok: true; enclosed: number; stolen: number; threatened: number } | { ok: false; error: string };
type PressPhase = 'start' | 'cancel';
type EnclosedEvent = { count: number; at: number } | null;
```

### Utilidades (`src/lib/`)

```ts
// supabase.ts
export const supabase: SupabaseClient;

// geo.ts — fórmulas de la sección 8
cellKey(x: number, y: number): string                                   // "x,y"
cellOf(map: MapRow, lng: number, lat: number): { x: number; y: number }
cellPolygon(map: MapRow, x: number, y: number): [number, number][]      // anillo cerrado de 5 puntos [lng, lat]
cellCenter(map: MapRow, x: number, y: number): [number, number]         // [lng, lat]
neighbors(x: number, y: number): Array<{ x: number; y: number }>

// fetchAll.ts — pagina de a 1000 filas
// makeQuery recibe (from, to) y devuelve la consulta con .range(from, to) aplicado
fetchAll<T>(makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]>
```

### Hooks

```ts
// src/i18n.ts (F03)
useLang(): { lang: 'es' | 'en'; setLang: (l: 'es' | 'en') => void }
// Cada componente tiene su propio diccionario local: const TEXT = { es: {...}, en: {...} }; TEXT[lang].clave

// src/game/useCells.ts (F03 inicial, F06 agrega realtime)
useCells(mapId: string): {
  map: MapRow | null; teams: Team[]; cells: Map<string, Cell>;   // clave = cellKey(x, y)
  loading: boolean; error: string | null;
  setCellLocal: (cell: Cell) => void;
}

// src/game/useConquest.ts (F07)
useConquest(args: { mapId: string; teamId: string; cells: Map<string, Cell>;
  setCellLocal: (c: Cell) => void }): {
  onCellPress: (x: number, y: number, phase: PressPhase) => void;  // mide el tiempo apretado
  progress: Map<string, number>;        // 0..1 por celda (anillo)
  lastEnclosed: EnclosedEvent;
  toast: string | null;
}

// src/room/usePresence.ts (F10)
usePresence(mapId: string, me?: { teamId: string }): { total: number; byTeam: Record<string, number> }

// src/game/usePulse.ts (F12)
usePulse(mapId: string): { sendTap: (x: number, y: number, teamId: string) => void;
  pulses: Map<string, { teamId: string; at: number }> }
```

### Componentes (props)

| Componente | Archivo | Props | Feature |
|---|---|---|---|
| `Start` | `src/onboarding/Start.tsx` | `{ onPlay: () => void }` | F04 |
| `Alias` | `src/onboarding/Alias.tsx` | `{ userId: string; onDone: () => void }` | F04 |
| `MapPicker` | `src/onboarding/MapPicker.tsx` | `{ onPick: (mapId: string) => void }` | F04, F14 |
| `TeamPicker` | `src/onboarding/TeamPicker.tsx` | `{ mapId: string; onJoined: (teamId: string) => void }` | F04 |
| `Shield` | `src/components/Shield.tsx` | `{ team: Team; size?: number }` | F04 |
| `Toast` | `src/components/Toast.tsx` | `{ message: string \| null }` | F07 |
| `GameScreen` | `src/game/GameScreen.tsx` | `{ mapId: string; teamId: string; onBack: () => void }` | F05 |
| `GameMap` | `src/game/GameMap.tsx` | `{ map: MapRow; teams: Team[]; cells: Map<string, Cell>; interactive: boolean; focus?: { lng: number; lat: number; zoom: number }; onCellPress?: (x: number, y: number, phase: PressPhase) => void; progress?: Map<string, number> }` | F05 |
| `ScoreBar` | `src/game/ScoreBar.tsx` | `{ teams: Team[]; cells: Map<string, Cell>; size?: 'sm' \| 'lg' }` | F05 |
| `EnclosureBanner` | `src/game/EnclosureBanner.tsx` | `{ event: EnclosedEvent }` | F08 |
| `Feed` | `src/room/Feed.tsx` | `{ mapId: string; teams: Team[]; limit?: number; variant?: 'compact' \| 'tv' }` | F09 |
| `OnlinePill` | `src/room/OnlinePill.tsx` | `{ mapId: string; teams: Team[]; me?: { teamId: string } }` | F10 |
| `TvScreen` | `src/room/TvScreen.tsx` | `{ mapId: string }` | F11 |
| `IslandAlert` | `src/game/IslandAlert.tsx` | `{ mapId: string; teamId: string; teams: Team[]; cells: Map<string, Cell> }` | F19 |
| `ProfileSheet` | `src/game/ProfileSheet.tsx` | `{ mapId: string; teamId: string; teams: Team[]; onClose: () => void }` | F18 |

## 13. Cómo agregar una ciudad nueva (después del evento)

1. Medir el giro y el tamaño de cuadra de la ciudad (o usar `angle_deg = 0` y un tamaño fijo).
2. Nueva migración con `insert into maps (...)` y `insert into teams (...)`.
3. Con datos de manzanas: correr un script como F17 para la máscara. Sin datos: `select seed_map_cells('<map_id>', true);`.
4. `npx supabase db push --remote -p "$SUPABASE_DB_PASSWORD" --yes`. No hay cambios de código.

Para anunciar ciudades antes de tenerlas: insertar en `maps` con `status = 'soon'` y sin equipos.

## 14. Fuera de alcance en los 90 minutos

- Otras ciudades jugables (sí se pueden mostrar como "Próximamente").
- Login con mail o Google.
- Fin de partida, temporadas o reinicio del mapa desde la app. (`reset_map` existe, pero solo para Laín, por CLI. No tiene pantalla.)
- Ranking individual (solo `cells_conquered`, sin pantalla).
- Grillas con varias direcciones dentro de una ciudad.
- Manzanas reales (polígonos) como celdas (sección 15).

## 15. Datos de manzanas y versión 2

### Fuente (verificada el 10/12)

| Dato | Valor |
|---|---|
| Fuente | Municipalidad de Rosario, servidor público `https://infomapa.rosario.gov.ar/wms/planobase` |
| Polígonos (WFS) | `?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=manzanas` (~15 MB, ~2 s) |
| Cantidad | 8.568 manzanas |
| Proyección | `EPSG:22185` (POSGAR 94 / Argentina 5). Se convierte a WGS84 con `proj4`. |
| Formato | Solo GML 2.1.2 / 3.1.1 (no hay GeoJSON). |
| Campos | `SECCION`, `MUNI_MANZA` |
| Otras capas | `Parcelas`, `segmentos_de_calle`, `sin_manzanas` |
| Imágenes (WMS) | capa `manzanas`. Sin CORS: sirve en Leaflet, no en MapLibre. |

Usos en v1: la máscara de celdas jugables (F17) y la capa visual de manzanas (F16).
Antes de publicar algo más grande: revisar las condiciones de uso de los datos y poner la atribución "Manzanas: Municipalidad de Rosario".

### Versión 2: manzanas reales como celdas

La grilla de v1 ya tiene una celda por manzana en el centro. La versión 2 usaría el polígono real de cada manzana:

1. **Vecinos:** dos manzanas son vecinas si están a menos de ~25 m. Las avenidas, parques y vías del tren pueden crear islas.
2. **Borde:** un nodo virtual `afuera` conectado a las manzanas del límite y del río.
3. **Rendimiento:** 8.568 polígonos, simplificados.
4. **Modelo:** generalizar "celda" a **zona** con una tabla de vecinos (`zones`, `zone_edges`). La grilla es un caso particular.
