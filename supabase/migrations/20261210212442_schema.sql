-- F02: esquema completo de Conquista (tablas, vista, RLS, funciones, realtime).
-- Los datos de Rosario (mapa, equipos y celdas) los carga F17.

-- =========================================================
-- 1. Tablas
-- =========================================================

create table public.maps (
  id         text primary key,
  name       text not null,
  country    text not null,
  status     text not null default 'hidden' check (status in ('live','soon','hidden')),
  lat0       double precision not null,
  lng0       double precision not null,
  kx         double precision not null,
  ky         double precision not null,
  angle_deg  double precision not null default 0,
  cell_u     double precision not null,
  cell_v     double precision not null,
  origin_u   double precision not null,
  origin_v   double precision not null,
  cols       int not null,
  rows       int not null,
  view_lat   double precision not null,
  view_lng   double precision not null,
  view_zoom  double precision not null,
  sort       int not null default 0
);

create table public.teams (
  id              text primary key,
  map_id          text not null references public.maps(id) on delete cascade,
  name            text not null,
  initials        text not null,
  color_primary   text not null,
  color_secondary text not null,
  crest_url       text,
  base_lat        double precision not null,
  base_lng        double precision not null,
  sort            int not null default 0
);
create index teams_map_id_idx on public.teams (map_id);

create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 3 and 20),
  created_at timestamptz not null default now()
);

create table public.memberships (
  user_id         uuid not null references public.profiles(id) on delete cascade,
  map_id          text not null references public.maps(id) on delete cascade,
  team_id         text not null references public.teams(id) on delete cascade,
  cells_conquered int not null default 0,
  cells_stolen    int not null default 0,
  last_conquer_at timestamptz,
  created_at      timestamptz not null default now(),
  primary key (user_id, map_id)
);

create table public.cells (
  map_id       text not null references public.maps(id) on delete cascade,
  x            int not null,
  y            int not null,
  owner        text references public.teams(id) on delete set null,
  is_base      boolean not null default false,
  updated_by   uuid,
  updated_at   timestamptz not null default now(),
  threat_team  text references public.teams(id) on delete set null,
  threat_by    uuid,
  threat_until timestamptz,
  primary key (map_id, x, y)
);

create table public.captures (
  id         bigint generated always as identity primary key,
  map_id     text not null references public.maps(id) on delete cascade,
  team_id    text not null references public.teams(id) on delete cascade,
  user_id    uuid,
  nickname   text,
  x          int not null,
  y          int not null,
  enclosed   int not null default 0,
  stolen     int not null default 0,
  kind       text not null default 'conquer' check (kind in ('conquer','island')),
  created_at timestamptz not null default now()
);
create index captures_map_created_idx on public.captures (map_id, created_at desc);

-- =========================================================
-- 2. Vista
-- =========================================================

create view public.map_scores as
  select map_id, owner as team_id, count(*) as cells
  from public.cells
  where owner is not null
  group by 1, 2;

-- =========================================================
-- 3. RLS
-- =========================================================

alter table public.maps        enable row level security;
alter table public.teams       enable row level security;
alter table public.profiles    enable row level security;
alter table public.memberships enable row level security;
alter table public.cells       enable row level security;
alter table public.captures    enable row level security;

create policy maps_select        on public.maps        for select to anon, authenticated using (true);
create policy teams_select       on public.teams       for select to anon, authenticated using (true);
create policy profiles_select    on public.profiles    for select to anon, authenticated using (true);
create policy memberships_select on public.memberships for select to anon, authenticated using (true);
create policy cells_select       on public.cells       for select to anon, authenticated using (true);
create policy captures_select    on public.captures    for select to anon, authenticated using (true);

create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- =========================================================
-- 4. Grants
-- =========================================================

revoke all on public.maps, public.teams, public.profiles, public.memberships,
              public.cells, public.captures, public.map_scores
  from anon, authenticated;
grant select on public.maps, public.teams, public.profiles, public.memberships,
                public.cells, public.captures, public.map_scores
  to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- =========================================================
-- 5. Funciones
-- =========================================================

-- lat/lng -> celda (SPEC 8)
create or replace function public.cell_of(p_map text, p_lat double precision, p_lng double precision)
returns table(i int, j int)
language sql
stable
security definer
set search_path = public
as $$
  select
    floor(((x * cos(t) + y * sin(t)) - m.origin_u) / m.cell_u)::int as i,
    floor(((-x * sin(t) + y * cos(t)) - m.origin_v) / m.cell_v)::int as j
  from public.maps m,
  lateral (select (p_lng - m.lng0) * m.kx as x,
                  (p_lat - m.lat0) * m.ky as y,
                  radians(m.angle_deg)    as t) g
  where m.id = p_map;
$$;

-- Crea celdas (rectángulo completo si p_full) y marca las bases 3x3.
create or replace function public.seed_map_cells(p_map text, p_full boolean default true)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cols    int;
  v_rows    int;
  v_created int := 0;
  v_n       int;
  v_team    record;
  v_ci      int;
  v_cj      int;
begin
  select cols, rows into v_cols, v_rows from public.maps where id = p_map;
  if not found then
    raise exception 'map % not found', p_map;
  end if;

  if p_full then
    insert into public.cells (map_id, x, y)
    select p_map, gx, gy
    from generate_series(0, v_cols - 1) gx, generate_series(0, v_rows - 1) gy
    on conflict do nothing;
    get diagnostics v_n = row_count;
    v_created := v_created + v_n;
  end if;

  for v_team in select id, base_lat, base_lng from public.teams where map_id = p_map loop
    select c.i, c.j into v_ci, v_cj from public.cell_of(p_map, v_team.base_lat, v_team.base_lng) c;

    insert into public.cells (map_id, x, y)
    select p_map, v_ci + dx, v_cj + dy
    from generate_series(-1, 1) dx, generate_series(-1, 1) dy
    on conflict do nothing;
    get diagnostics v_n = row_count;
    v_created := v_created + v_n;

    update public.cells
       set owner = v_team.id, is_base = true, updated_at = now(),
           threat_team = null, threat_by = null, threat_until = null
     where map_id = p_map
       and x between v_ci - 1 and v_ci + 1
       and y between v_cj - 1 and v_cj + 1;
  end loop;

  return v_created;
end;
$$;

-- Unirse a un equipo de un mapa (fijo).
create or replace function public.join_map(p_map text, p_team text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_team text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;

  select team_id into v_team from public.memberships where user_id = v_uid and map_id = p_map;
  if found then
    return jsonb_build_object('ok', true, 'team_id', v_team);
  end if;

  if not exists (select 1 from public.teams where id = p_team and map_id = p_map) then
    return jsonb_build_object('ok', false, 'error', 'invalid_team');
  end if;

  insert into public.memberships (user_id, map_id, team_id)
  values (v_uid, p_map, p_team)
  on conflict (user_id, map_id) do nothing;

  select team_id into v_team from public.memberships where user_id = v_uid and map_id = p_map;
  return jsonb_build_object('ok', true, 'team_id', v_team);
end;
$$;

-- Conquistar una celda (sin encierro; F08 la reemplaza).
create or replace function public.conquer(p_map text, p_x int, p_y int, p_expected_owner text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_team      text;
  v_last      timestamptz;
  v_cell      public.cells%rowtype;
  v_prev      text;
  v_stolen    int := 0;
  v_enclosed  int := 0;
  v_threat    int := 0;
  v_nick      text;
  v_capture   public.captures%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  -- 1. Equipo del usuario
  select team_id into v_team from public.memberships where user_id = v_uid and map_id = p_map;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_member');
  end if;

  -- 2. Bloqueo del mapa
  perform pg_advisory_xact_lock(hashtext(p_map));

  -- 3. Validaciones
  select * into v_cell from public.cells where map_id = p_map and x = p_x and y = p_y;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_cell.is_base then
    return jsonb_build_object('ok', false, 'error', 'is_base');
  end if;
  if v_cell.owner = v_team then
    return jsonb_build_object('ok', false, 'error', 'already_yours');
  end if;
  if v_cell.owner is distinct from p_expected_owner then
    return jsonb_build_object('ok', false, 'error', 'changed');
  end if;
  if not exists (
    select 1 from public.cells n
    where n.map_id = p_map and n.owner = v_team
      and (n.x, n.y) in ((p_x + 1, p_y), (p_x - 1, p_y), (p_x, p_y + 1), (p_x, p_y - 1))
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_adjacent');
  end if;

  select last_conquer_at into v_last
    from public.memberships where user_id = v_uid and map_id = p_map for update;
  if v_last is not null and v_last > now() - interval '300 milliseconds' then
    return jsonb_build_object('ok', false, 'error', 'too_fast');
  end if;

  -- 4. Conquista
  v_prev := v_cell.owner;
  update public.cells
     set owner = v_team, updated_by = v_uid, updated_at = now(),
         threat_team = null, threat_by = null, threat_until = null
   where map_id = p_map and x = p_x and y = p_y;
  if v_prev is not null and v_prev <> v_team then
    v_stolen := 1;
  end if;

  -- 5. Encierro: lo agrega F08.

  -- 6. Contadores y feed
  update public.memberships
     set cells_conquered = cells_conquered + 1 + v_enclosed,
         cells_stolen    = cells_stolen + v_stolen,
         last_conquer_at = now()
   where user_id = v_uid and map_id = p_map;

  select nickname into v_nick from public.profiles where id = v_uid;

  insert into public.captures (map_id, team_id, user_id, nickname, x, y, enclosed, stolen, kind)
  values (p_map, v_team, v_uid, v_nick, p_x, p_y, v_enclosed, v_stolen, 'conquer')
  returning * into v_capture;

  -- 6b. Broadcast desde la base (canales públicos)
  perform realtime.send(
    jsonb_build_object('cells', jsonb_build_array(jsonb_build_object(
      'x', p_x, 'y', p_y, 'owner', v_team, 'threat_team', null, 'threat_until', null))),
    'cells', 'cells:' || p_map, false);
  perform realtime.send(to_jsonb(v_capture), 'capture', 'feed:' || p_map, false);

  -- 7. Resultado
  return jsonb_build_object('ok', true, 'enclosed', v_enclosed, 'stolen', v_stolen, 'threatened', v_threat);
end;
$$;

-- Limpiar un mapa (solo Laín, por CLI).
create or replace function public.reset_map(p_map text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_map));
  update public.cells
     set owner = null, updated_by = null, updated_at = now()
   where map_id = p_map and not is_base;
  update public.cells
     set threat_team = null, threat_by = null, threat_until = null
   where map_id = p_map and threat_team is not null;
  delete from public.captures where map_id = p_map;
  update public.memberships
     set cells_conquered = 0, cells_stolen = 0, last_conquer_at = null
   where map_id = p_map;
  perform realtime.send(jsonb_build_object('cells', '[]'::jsonb, 'refetch', true),
                        'cells', 'cells:' || p_map, false);
end;
$$;

-- =========================================================
-- 6. Permisos de funciones
-- =========================================================

revoke execute on function public.cell_of(text, double precision, double precision),
                           public.seed_map_cells(text, boolean),
                           public.reset_map(text)
  from public, anon, authenticated;
revoke execute on function public.join_map(text, text),
                           public.conquer(text, int, int, text)
  from public, anon;
grant execute on function public.join_map(text, text),
                          public.conquer(text, int, int, text)
  to authenticated;

-- =========================================================
-- 7. Realtime (plan B: Postgres Changes)
-- =========================================================

alter publication supabase_realtime add table public.cells, public.captures;
