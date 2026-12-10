-- F19: islas en peligro (10 s para rescatarlas).
-- - island_pass(p_map, p_all): helper interno. Borra amenazas rescatadas y pasa al atacante
--   las islas vencidas que siguen perdidas (SPEC 4, "Resolución de islas").
-- - conquer: las islas del rival quedan en peligro 10 s (en vez de cambiar al instante).
--   Al principio resuelve amenazas vencidas; después de un robo revisa rescates.
-- - resolve_threats(p_map): pública (anon, authenticated). Solo resuelve amenazas vencidas.

-- =========================================================
-- 1. island_pass (interno, sin grants)
-- =========================================================

create or replace function public.island_pass(p_map text, p_all boolean)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_t        text;
  v_changed  jsonb := '[]'::jsonb;
  v_more     jsonb;
  v_flipped  int := 0;
  v_cleared  int := 0;
  v_n        int;
  v_fx       int[];
  v_fy       int[];
  v_nick     text;
  v_cap      public.captures%rowtype;
  r          record;
begin
  for v_t in
    select distinct c.threat_team from public.cells c
     where c.map_id = p_map and c.threat_team is not null and c.threat_until is not null
       and (p_all or c.threat_until <= now())
  loop
    -- Celdas amenazadas por T que siguen perdidas: no son de T, no están conectadas con su base
    -- y no se llega a ellas desde "afuera" sin pasar por celdas de T.
    with recursive outside(x, y) as (
      select c.x, c.y
        from public.cells c
       where c.map_id = p_map and c.owner is distinct from v_t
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
       where n.owner is distinct from v_t
    ),
    safe(x, y, owner) as (
      select c.x, c.y, c.owner
        from public.cells c
       where c.map_id = p_map and c.is_base and c.owner is not null
      union
      select n.x, n.y, n.owner
        from safe s
        cross join (values (1, 0), (-1, 0), (0, 1), (0, -1)) d(dx, dy)
        join public.cells n
          on n.map_id = p_map and n.x = s.x + d.dx and n.y = s.y + d.dy
       where n.owner = s.owner
    )
    select array_agg(c.x), array_agg(c.y)
      into v_fx, v_fy
      from public.cells c
     where c.map_id = p_map and c.threat_team = v_t and c.threat_until is not null
       and (p_all or c.threat_until <= now())
       and c.owner is not null and c.owner <> v_t and not c.is_base
       and not exists (select 1 from safe s where s.x = c.x and s.y = c.y)
       and not exists (select 1 from outside o where o.x = c.x and o.y = c.y);

    -- Rescatadas (o anillo roto): borrar la amenaza.
    with upd as (
      update public.cells c
         set threat_team = null, threat_by = null, threat_until = null
       where c.map_id = p_map and c.threat_team = v_t and c.threat_until is not null
         and (p_all or c.threat_until <= now())
         and not exists (
           select 1 from unnest(coalesce(v_fx, '{}'::int[]), coalesce(v_fy, '{}'::int[])) u(x, y)
            where u.x = c.x and u.y = c.y)
      returning c.x, c.y, c.owner
    )
    select count(*),
           coalesce(jsonb_agg(jsonb_build_object('x', x, 'y', y, 'owner', owner,
                                                 'threat_team', null, 'threat_until', null)), '[]'::jsonb)
      into v_n, v_more
      from upd;
    v_cleared := v_cleared + v_n;
    v_changed := v_changed || v_more;

    -- Perdidas y vencidas: pasan a T. Una fila de captures por jugador que cerró el anillo.
    if v_fx is not null then
      for r in
        with upd as (
          update public.cells c
             set owner = v_t, updated_by = c.threat_by, updated_at = now(),
                 threat_team = null, threat_by = null, threat_until = null
            from unnest(v_fx, v_fy) u(x, y)
           where c.map_id = p_map and c.x = u.x and c.y = u.y and c.threat_until <= now()
          returning c.x, c.y, c.updated_by as by
        )
        select upd.by, count(*)::int as n,
               (array_agg(upd.x order by upd.x, upd.y))[1] as fx,
               (array_agg(upd.y order by upd.x, upd.y))[1] as fy,
               jsonb_agg(jsonb_build_object('x', upd.x, 'y', upd.y, 'owner', v_t,
                                            'threat_team', null, 'threat_until', null)) as cells
          from upd
         group by upd.by
      loop
        v_flipped := v_flipped + r.n;
        v_changed := v_changed || r.cells;
        if r.by is not null then
          update public.memberships
             set cells_conquered = cells_conquered + r.n,
                 cells_stolen    = cells_stolen + r.n
           where user_id = r.by and map_id = p_map;
        end if;
        v_nick := null;
        select nickname into v_nick from public.profiles where id = r.by;
        insert into public.captures (map_id, team_id, user_id, nickname, x, y, enclosed, stolen, kind)
        values (p_map, v_t, r.by, v_nick, r.fx, r.fy, r.n, r.n, 'island')
        returning * into v_cap;
        perform realtime.send(to_jsonb(v_cap), 'capture', 'feed:' || p_map, false);
      end loop;
    end if;
  end loop;

  return jsonb_build_object('flipped', v_flipped, 'cleared', v_cleared, 'cells', v_changed);
end;
$$;

revoke execute on function public.island_pass(text, boolean) from public, anon, authenticated;

-- =========================================================
-- 2. resolve_threats (pública: la llaman los clientes y la TV)
-- =========================================================

create or replace function public.resolve_threats(p_map text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(p_map));
  if not exists (select 1 from public.cells
                  where map_id = p_map and threat_until is not null and threat_until <= now()) then
    return jsonb_build_object('ok', true, 'flipped', 0, 'cleared', 0);
  end if;
  v_res := public.island_pass(p_map, false);
  if jsonb_array_length(v_res->'cells') > 0 then
    perform realtime.send(jsonb_build_object('cells', v_res->'cells'), 'cells', 'cells:' || p_map, false);
  end if;
  return jsonb_build_object('ok', true, 'flipped', (v_res->>'flipped')::int,
                            'cleared', (v_res->>'cleared')::int);
end;
$$;

revoke execute on function public.resolve_threats(text) from public;
grant execute on function public.resolve_threats(text) to anon, authenticated;

-- =========================================================
-- 3. conquer con islas en peligro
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
  v_res       jsonb;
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

  -- 2b. F19: resolver islas con la cuenta vencida (consulta rápida con exists).
  if exists (select 1 from public.cells
              where map_id = p_map and threat_until is not null and threat_until <= now()) then
    v_res := public.island_pass(p_map, false);
    if jsonb_array_length(v_res->'cells') > 0 then
      perform realtime.send(jsonb_build_object('cells', v_res->'cells'), 'cells', 'cells:' || p_map, false);
    end if;
  end if;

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

      -- F19: islas del rival adentro sin conexión con su base quedan en peligro 10 s.
      -- Si ya tenían una amenaza activa, no se cambia.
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
             set threat_team = v_team, threat_by = v_uid,
                 threat_until = now() + interval '10 seconds'
            from unnest(v_in_x, v_in_y) u(x, y)
           where c.map_id = p_map and c.x = u.x and c.y = u.y
             and c.owner is not null and c.owner <> v_team and not c.is_base
             and (c.threat_until is null or c.threat_until <= now())
             and not exists (select 1 from safe s where s.x = c.x and s.y = c.y)
          returning c.x, c.y, c.owner, c.threat_team, c.threat_until
        )
        select count(*),
               coalesce(jsonb_agg(jsonb_build_object('x', x, 'y', y, 'owner', owner,
                                                     'threat_team', threat_team,
                                                     'threat_until', threat_until)), '[]'::jsonb)
          into v_n, v_more
          from upd;
        v_threat := v_threat + v_n;
        v_changed := v_changed || v_more;
      end if;
    end if;
  end if;

  -- 5b. F19: un robo puede rescatar una isla (o romper un anillo): revisar amenazas activas.
  if v_prev is not null and exists (
    select 1 from public.cells
     where map_id = p_map and threat_until is not null and threat_until > now()
  ) then
    v_res := public.island_pass(p_map, true);
    v_changed := v_changed || (v_res->'cells');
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
