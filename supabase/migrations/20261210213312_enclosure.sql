-- F08: encierro en `conquer` (regla simple: islas al instante) + atajo de arcos.
-- También crea el mapa oculto `test` y `reset_test_map()` para el smoke test.

-- =========================================================
-- 1. conquer con encierro
-- =========================================================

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
  v_ring      boolean[];
  v_arcs      int := 0;
  v_in_x      int[];
  v_in_y      int[];
  v_rivals    int := 0;
  v_n         int;
  v_changed   jsonb;
  v_more      jsonb;
  i           int;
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
  v_changed := jsonb_build_array(jsonb_build_object(
    'x', p_x, 'y', p_y, 'owner', v_team, 'threat_team', null, 'threat_until', null));

  -- 5. Encierro (SPEC 4). Atajo: contar arcos de celdas propias entre las 8 vecinas.
  select array_agg(coalesce(c.owner = v_team, false) order by d.k) into v_ring
    from (values (1, 0, 1), (2, 1, 1), (3, 1, 0), (4, 1, -1),
                 (5, 0, -1), (6, -1, -1), (7, -1, 0), (8, -1, 1)) d(k, dx, dy)
    left join public.cells c
      on c.map_id = p_map and c.x = p_x + d.dx and c.y = p_y + d.dy;
  for i in 1..8 loop
    if v_ring[i] and not v_ring[case when i = 1 then 8 else i - 1 end] then
      v_arcs := v_arcs + 1;
    end if;
  end loop;

  if v_arcs >= 2 or v_stolen = 1 then
    -- afuera: BFS desde las celdas no-T con algún vecino inexistente.
    -- adentro: celdas no-T que no están afuera.
    with recursive outside(x, y) as (
      select c.x, c.y
        from public.cells c
       where c.map_id = p_map and c.owner is distinct from v_team
         and (   not exists (select 1 from public.cells n where n.map_id = p_map and n.x = c.x + 1 and n.y = c.y)
              or not exists (select 1 from public.cells n where n.map_id = p_map and n.x = c.x - 1 and n.y = c.y)
              or not exists (select 1 from public.cells n where n.map_id = p_map and n.x = c.x and n.y = c.y + 1)
              or not exists (select 1 from public.cells n where n.map_id = p_map and n.x = c.x and n.y = c.y - 1))
      union
      select n.x, n.y
        from outside o
        cross join (values (1, 0), (-1, 0), (0, 1), (0, -1)) d(dx, dy)
        join public.cells n
          on n.map_id = p_map and n.x = o.x + d.dx and n.y = o.y + d.dy
       where n.owner is distinct from v_team
    )
    select array_agg(c.x), array_agg(c.y), count(*) filter (where c.owner is not null)
      into v_in_x, v_in_y, v_rivals
      from public.cells c
     where c.map_id = p_map and c.owner is distinct from v_team
       and not exists (select 1 from outside o where o.x = c.x and o.y = c.y);

    if v_in_x is not null then
      -- Celdas vacías adentro: pasan a T.
      with upd as (
        update public.cells c
           set owner = v_team, updated_by = v_uid, updated_at = now(),
               threat_team = null, threat_by = null, threat_until = null
          from unnest(v_in_x, v_in_y) u(x, y)
         where c.map_id = p_map and c.x = u.x and c.y = u.y
           and c.owner is null and not c.is_base
        returning c.x, c.y
      )
      select count(*),
             coalesce(jsonb_agg(jsonb_build_object('x', x, 'y', y, 'owner', v_team,
                                                   'threat_team', null, 'threat_until', null)), '[]'::jsonb)
        into v_n, v_more
        from upd;
      v_enclosed := v_enclosed + v_n;
      v_changed := v_changed || v_more;

      -- Islas del rival adentro sin conexión con su base: pasan a T al instante (F19: 10 s).
      if v_rivals > 0 then
        with recursive safe(x, y, owner) as (
          select c.x, c.y, c.owner
            from public.cells c
           where c.map_id = p_map and c.is_base and c.owner is not null and c.owner <> v_team
          union
          select n.x, n.y, n.owner
            from safe s
            cross join (values (1, 0), (-1, 0), (0, 1), (0, -1)) d(dx, dy)
            join public.cells n
              on n.map_id = p_map and n.x = s.x + d.dx and n.y = s.y + d.dy
           where n.owner = s.owner
        ),
        upd as (
          update public.cells c
             set owner = v_team, updated_by = v_uid, updated_at = now(),
                 threat_team = null, threat_by = null, threat_until = null
            from unnest(v_in_x, v_in_y) u(x, y)
           where c.map_id = p_map and c.x = u.x and c.y = u.y
             and c.owner is not null and c.owner <> v_team and not c.is_base
             and not exists (select 1 from safe s where s.x = c.x and s.y = c.y)
          returning c.x, c.y
        )
        select count(*),
               coalesce(jsonb_agg(jsonb_build_object('x', x, 'y', y, 'owner', v_team,
                                                     'threat_team', null, 'threat_until', null)), '[]'::jsonb)
          into v_n, v_more
          from upd;
        v_enclosed := v_enclosed + v_n;
        v_stolen := v_stolen + v_n;
        v_changed := v_changed || v_more;
      end if;
    end if;
  end if;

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

  -- 6b. Broadcast desde la base (canales públicos): todas las celdas que cambiaron.
  perform realtime.send(jsonb_build_object('cells', v_changed), 'cells', 'cells:' || p_map, false);
  perform realtime.send(to_jsonb(v_capture), 'capture', 'feed:' || p_map, false);

  -- 7. Resultado
  return jsonb_build_object('ok', true, 'enclosed', v_enclosed, 'stolen', v_stolen,
                            'threatened', v_threat, 'arcs', v_arcs);
end;
$$;

revoke execute on function public.conquer(text, int, int, text) from public, anon;
grant execute on function public.conquer(text, int, int, text) to authenticated;

-- =========================================================
-- 2. Mapa de prueba `test` (oculto) 10 x 10 sin giro
-- =========================================================

insert into public.maps (id, name, country, status, sort, lat0, lng0, kx, ky, angle_deg,
                         cell_u, cell_v, origin_u, origin_v, cols, rows, view_lat, view_lng, view_zoom)
values ('test', 'Test', 'Test', 'hidden', 99, 0, 0, 100000, 100000, 0,
        100, 100, 0, 0, 10, 10, 0.005, 0.005, 15)
on conflict (id) do nothing;

insert into public.teams (id, map_id, name, initials, color_primary, color_secondary, crest_url, base_lat, base_lng, sort)
values
  ('test_a', 'test', 'Test A', 'TA', '#1E4FD8', '#FFD100', null, 0.0045, 0.0025, 1),
  ('test_b', 'test', 'Test B', 'TB', '#D7263D', '#111111', null, 0.0085, 0.0085, 2)
on conflict (id) do nothing;

select public.seed_map_cells('test', true);

-- =========================================================
-- 3. reset_test_map(): limpia solo el mapa `test`
-- =========================================================

create or replace function public.reset_test_map()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('test'));
  update public.cells
     set owner = null, updated_by = null, updated_at = now(),
         threat_team = null, threat_by = null, threat_until = null
   where map_id = 'test' and not is_base;
  perform realtime.send(jsonb_build_object('cells', '[]'::jsonb, 'refetch', true),
                        'cells', 'cells:test', false);
end;
$$;

revoke execute on function public.reset_test_map() from public;
grant execute on function public.reset_test_map() to anon, authenticated;
