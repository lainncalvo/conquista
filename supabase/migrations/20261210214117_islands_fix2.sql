-- F19 fix: island_pass usaba la columna `by` (palabra reservada) en el record del loop.
-- (20261210214104_islands_fix.sql quedó vacía por error.)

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
          returning c.x, c.y, c.updated_by as uid
        )
        select upd.uid, count(*)::int as n,
               (array_agg(upd.x order by upd.x, upd.y))[1] as fx,
               (array_agg(upd.y order by upd.x, upd.y))[1] as fy,
               jsonb_agg(jsonb_build_object('x', upd.x, 'y', upd.y, 'owner', v_t,
                                            'threat_team', null, 'threat_until', null)) as cells
          from upd
         group by upd.uid
      loop
        v_flipped := v_flipped + r.n;
        v_changed := v_changed || r.cells;
        if r.uid is not null then
          update public.memberships
             set cells_conquered = cells_conquered + r.n,
                 cells_stolen    = cells_stolen + r.n
           where user_id = r.uid and map_id = p_map;
        end if;
        v_nick := null;
        select nickname into v_nick from public.profiles where id = r.uid;
        insert into public.captures (map_id, team_id, user_id, nickname, x, y, enclosed, stolen, kind)
        values (p_map, v_t, r.uid, v_nick, r.fx, r.fy, r.n, r.n, 'island')
        returning * into v_cap;
        perform realtime.send(to_jsonb(v_cap), 'capture', 'feed:' || p_map, false);
      end loop;
    end if;
  end loop;

  return jsonb_build_object('flipped', v_flipped, 'cleared', v_cleared, 'cells', v_changed);
end;
$$;

revoke execute on function public.island_pass(text, boolean) from public, anon, authenticated;
