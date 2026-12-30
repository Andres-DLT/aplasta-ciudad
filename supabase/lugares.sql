-- Aplasta Ciudad: the tables by city and by week, beside the world table (records.sql, which has to be there first).
-- Paste all of this once in the project's SQL Editor and press Run, after records.sql. Running it again is safe: it
-- updates the functions and keeps the records. It adds tables and functions and changes nothing of records.sql, so a game
-- that was not updated yet plays exactly as before.
--
-- A city is the game's own name for it ('cdmx', 'nyc', 'tokyo'…): a new city in the game has its table at once, with
-- nothing to add here. A week runs from Monday to Sunday in UTC and is kept as its ISO year and week (202701).
-- The same checks as records.sql: the tables have row level security on and no policies, and only the functions below,
-- which check every round before saving it, can be called from the browser.

-- ---- tables ------------------------------------------------------------------------------------------------------
-- each player's best of a mode in a city (week 0), in the whole week (place ''), and in a city that week
create table if not exists public.ac_place_scores (
  player_id bigint not null references public.ac_players(id) on delete cascade,
  mode text not null,
  place text not null default '',     -- the city; '' for every city
  week int not null default 0,         -- YYYYWW; 0 for every week
  monster text not null,
  score int not null,
  pct real not null default 0,
  level smallint,
  secs real not null,
  at timestamptz not null default now(),
  primary key (player_id, mode, place, week)
);
create index if not exists ac_place_board on public.ac_place_scores (mode, place, week, score desc);
create table if not exists public.ac_place_sends (
  player_id bigint not null references public.ac_players(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists ac_place_sends_player on public.ac_place_sends (player_id, at);

alter table public.ac_place_scores enable row level security;
alter table public.ac_place_sends enable row level security;
revoke all on public.ac_place_scores, public.ac_place_sends from anon, authenticated, public;

-- ---- helpers (not callable from the browser) ------------------------------------------------------------------------
create or replace function public.ac_week() returns int
language sql stable set search_path = '' as $$ select to_char(now() at time zone 'utc', 'IYYYIW')::int $$;
-- the moment the week ends: next Monday at 00:00 UTC
create or replace function public.ac_week_end() returns timestamptz
language sql stable set search_path = '' as $$ select (date_trunc('week', now() at time zone 'utc') + interval '7 days') at time zone 'utc' $$;
-- the table of one mode, city and week: the best 25 and where the caller stands
create or replace function public.ac_place_table(p_mode text, p_place text, p_week int, p_pid bigint) returns json
language sql stable set search_path = '' as $$
  with ranked as (
    select s.*, rank() over (order by s.score desc) as place_n, row_number() over (order by s.score desc, s.at asc) as rn
    from public.ac_place_scores s where s.mode = p_mode and s.place = p_place and s.week = p_week
  )
  select json_build_object(
    'top', (select coalesce(json_agg(json_build_object('r', r.place_n, 'n', p.nick, 's', r.score, 'm', r.monster, 'p', round(r.pct::numeric), 'l', r.level, 'me', coalesce(r.player_id = p_pid, false)) order by r.rn), '[]'::json)
       from ranked r join public.ac_players p on p.id = r.player_id where r.rn <= 25),
    'me', (select json_build_object('r', r.place_n, 's', r.score, 'm', r.monster) from ranked r where r.player_id = p_pid),
    'total', (select count(*) from ranked))
$$;
revoke all on function public.ac_week(), public.ac_week_end(), public.ac_place_table(text, text, int, bigint) from public, anon, authenticated;

-- ---- what the game calls --------------------------------------------------------------------------------------------
-- a finished round, with its city. Keeps the player's best of that mode in the city, in the week and in the city that
-- week, and says where the round puts them in the week's table and in the city's. Only the current table's modes
-- (the ones that end in 2) and not the daily challenge, which already is a table of its own each day.
create or replace function public.ac_submit_place(p_token text, p_mode text, p_monster text, p_score int, p_pct real, p_secs real,
  p_level int default null, p_place text default '') returns json
language plpgsql volatile security definer set search_path = '' as $$
declare pid bigint := public.ac_player_of(p_token); w int := public.ac_week(); pl text := coalesce(p_place, ''); k record; res json := '{}'::json;
  old int; best int; n bigint; tot bigint;
begin
  if pid is null then return json_build_object('ok', false, 'err', 'auth'); end if;
  if p_mode is null or p_mode not in ('time2', 'free2', 'campaign2') then return json_build_object('ok', false, 'err', 'mode'); end if;
  if p_monster not in ('reptil', 'cangrejo', 'golem', 'pulpo', 'ala', 'escarabajo', 'gorila') then return json_build_object('ok', false, 'err', 'monster'); end if;
  if pl !~ '^[a-z]{2,12}$' then return json_build_object('ok', false, 'err', 'place'); end if;
  if p_secs is null or p_secs < 8 or p_secs > (case p_mode when 'free2' then 7200 when 'campaign2' then 1800 else 420 end) then
    return json_build_object('ok', false, 'err', 'secs'); end if;
  if p_pct is null or p_pct < 0 or p_pct > 100 then return json_build_object('ok', false, 'err', 'pct'); end if;
  if p_score is null or p_score < 1 or p_score > public.ac_max_score(p_mode, p_secs, p_level, p_pct) then return json_build_object('ok', false, 'err', 'score'); end if;
  if p_mode = 'campaign2' and (p_level is null or p_level < 1 or p_level > 12) then return json_build_object('ok', false, 'err', 'level'); end if;
  -- how often: a few seconds apart, 6 a minute and 300 a day for a player
  if exists (select 1 from public.ac_place_sends where player_id = pid and at > now() - interval '3 seconds')
    or (select count(*) from public.ac_place_sends where player_id = pid and at > now() - interval '1 minute') >= 6 then
    return json_build_object('ok', false, 'err', 'slow'); end if;
  if (select count(*) from public.ac_place_sends where player_id = pid and at > now() - interval '1 day') >= 300 then
    return json_build_object('ok', false, 'err', 'limit'); end if;
  insert into public.ac_place_sends (player_id) values (pid);
  delete from public.ac_place_sends where at < now() - interval '2 days';

  for k in select * from (values ('city', pl, 0), ('week', '', w), ('cityweek', pl, w)) as v(name, place, week) loop
    select score into old from public.ac_place_scores where player_id = pid and mode = p_mode and place = k.place and week = k.week;
    if old is null or p_score > old then
      insert into public.ac_place_scores (player_id, mode, place, week, monster, score, pct, level, secs)
        values (pid, p_mode, k.place, k.week, p_monster, p_score, p_pct, case when p_mode = 'campaign2' then p_level end, p_secs)
        on conflict (player_id, mode, place, week) do update set monster = excluded.monster, score = excluded.score, pct = excluded.pct,
          level = excluded.level, secs = excluded.secs, at = now();
    end if;
    select score into best from public.ac_place_scores where player_id = pid and mode = p_mode and place = k.place and week = k.week;
    select count(*) + 1 into n from public.ac_place_scores where mode = p_mode and place = k.place and week = k.week and score > best;
    select count(*) into tot from public.ac_place_scores where mode = p_mode and place = k.place and week = k.week;
    res := (res::jsonb || jsonb_build_object(k.name, jsonb_build_object('rank', n, 'total', tot, 'best', best, 'up', old is null or p_score > old)))::json;
  end loop;
  return (res::jsonb || jsonb_build_object('ok', true, 'ends', public.ac_week_end()))::json;
end $$;

-- the table of a mode in one city (p_week 0) or in this week (p_week 1), in every city (p_place '') or in one.
-- The table of every city and every week is records.sql's ac_board.
create or replace function public.ac_board_place(p_mode text, p_place text default '', p_week int default 0, p_token text default null) returns json
language plpgsql stable security definer set search_path = '' as $$
declare pl text := coalesce(p_place, ''); w int := case when coalesce(p_week, 0) = 0 then 0 else public.ac_week() end;
  pid bigint := case when coalesce(p_token, '') = '' then null else public.ac_player_of(p_token) end; tb json; mynick text;
begin
  if p_mode is null or p_mode not in ('time2', 'free2', 'campaign2') then return json_build_object('ok', false, 'err', 'mode'); end if;
  if pl <> '' and pl !~ '^[a-z]{2,12}$' then return json_build_object('ok', false, 'err', 'place'); end if;
  if pl = '' and w = 0 then return json_build_object('ok', false, 'err', 'place'); end if;
  tb := public.ac_place_table(p_mode, pl, w, pid);
  if pid is not null then select nick into mynick from public.ac_players where id = pid; end if;
  return json_build_object('ok', true, 'top', tb->'top', 'me', tb->'me', 'total', tb->'total', 'nick', mynick, 'signed', pid is not null,
    'week', w, 'ends', case when w = 0 then null else public.ac_week_end() end);
end $$;

revoke all on function public.ac_submit_place(text, text, text, int, real, real, int, text), public.ac_board_place(text, text, int, text) from public;
grant execute on function public.ac_submit_place(text, text, text, int, real, real, int, text), public.ac_board_place(text, text, int, text) to anon, authenticated;

-- PostgREST: read the new functions now
notify pgrst, 'reload schema';
