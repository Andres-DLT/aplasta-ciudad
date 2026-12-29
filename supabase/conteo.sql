-- Aplasta Ciudad: how the game is played, in totals (Supabase, free plan).
-- Paste all of this once in the project's SQL Editor and press Run. Running it again is safe.
--
-- One row for each day and thing counted: how many times. No player, no device, no address and no time of day: nothing here
-- can tell who did what, or join two of the counts. The browser can only add to them (ac_count), never read them.

create table if not exists public.ac_stats (
  day date not null,
  name text not null,
  n bigint not null default 0,
  primary key (day, name)
);
-- how many messages came in each minute, only to stop a flood; the old ones are erased
create table if not exists public.ac_stats_rate (
  minute timestamptz primary key,
  n int not null default 0
);
alter table public.ac_stats enable row level security;
alter table public.ac_stats_rate enable row level security;
revoke all on public.ac_stats, public.ac_stats_rate from anon, authenticated, public;

-- p_events: { "name": how many, … }, at most 40 names of a-z, 0-9 and _, each up to 50 times. A day holds up to 300 names.
create or replace function public.ac_count(p_events jsonb) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Mexico_City')::date; k text; v jsonb; c int; many int := 0;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'object' or length(p_events::text) > 3000 then return json_build_object('ok', false, 'err', 'events'); end if;
  insert into public.ac_stats_rate as r (minute, n) values (date_trunc('minute', now()), 1) on conflict (minute) do update set n = r.n + 1 returning n into c;
  if c > 900 then return json_build_object('ok', false, 'err', 'slow'); end if;
  if c = 1 then delete from public.ac_stats_rate where minute < now() - interval '1 hour'; end if;
  for k, v in select * from jsonb_each(p_events) order by 1 loop
    many := many + 1; exit when many > 40;
    if k !~ '^[a-z][a-z0-9_]{1,31}$' or jsonb_typeof(v) <> 'number' then continue; end if;
    c := least(50, greatest(0, floor((v #>> '{}')::numeric)))::int;
    if c = 0 then continue; end if;
    update public.ac_stats set n = n + c where day = hoy and name = k;
    if not found then
      if (select count(*) from public.ac_stats where day = hoy) >= 300 then continue; end if;
      insert into public.ac_stats as s (day, name, n) values (hoy, k, c) on conflict (day, name) do update set n = s.n + excluded.n;
    end if;
  end loop;
  return json_build_object('ok', true);
end $$;
revoke all on function public.ac_count(jsonb) from public;
grant execute on function public.ac_count(jsonb) to anon, authenticated;

-- PostgREST: read the new function now
notify pgrst, 'reload schema';

-- To look at it (SQL Editor): the last 14 days, a column for each thing that tells how the game is doing
-- select day, max(n) filter (where name = 'abre') abren, max(n) filter (where name = 'nuevo') nuevos,
--   max(n) filter (where name = 'tut_termina') terminan_tutorial, max(n) filter (where name = 'nuevo_juega_2') juegan_otra,
--   max(n) filter (where name = 'regresa_dia_1') regresan_al_dia_siguiente, sum(n) filter (where name like 'juega_%') partidas,
--   max(n) filter (where name = 'reto_manda') retos_mandados, max(n) filter (where name = 'reto_abre') retos_abiertos
-- from public.ac_stats where day > current_date - 14 group by day order by day desc;
