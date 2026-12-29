-- Aplasta Ciudad: the world records table (Supabase, free plan).
-- Paste all of this once in the project's SQL Editor and press Run. Running it again is safe: it updates the functions
-- and keeps the players and their records.
--
-- How it stays safe with a key that anyone can read in the game's code:
--  * The tables have row level security on and no policies, and the anon and authenticated roles get no rights on them,
--    so nobody can read or write a table straight from the browser.
--  * The browser can only call the functions below. They check every name and score before anything is saved:
--    the name (length, letters, rude words), the score against what a round of that length can give, the length of
--    the round, the mode and the monster, and how often the same player or the same connection sends.
--  * A player only writes a name; this device keeps a token that the table knows only as a hash.

create extension if not exists pgcrypto with schema extensions;

-- ---- tables ------------------------------------------------------------------------------------------------------
create table if not exists public.ac_players (
  id bigint generated always as identity primary key,
  nick text not null,                  -- the name the player chose; two players may choose the same one
  created_at timestamptz not null default now()
);
create table if not exists public.ac_tokens (
  token_hash text primary key,
  player_id bigint not null references public.ac_players(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.ac_scores (
  player_id bigint not null references public.ac_players(id) on delete cascade,
  mode text not null,
  monster text not null,
  day int not null default 0,          -- the daily challenge's date (YYYYMMDD); 0 for the other modes
  score int not null,
  pct real not null default 0,         -- how much of the city fell
  level smallint,                      -- the campaign's level
  city int,
  secs real not null,
  at timestamptz not null default now(),
  primary key (player_id, mode, monster, day)
);
create index if not exists ac_scores_board on public.ac_scores (mode, day, score desc);
create index if not exists ac_scores_board_mon on public.ac_scores (mode, monster, day, score desc);
create table if not exists public.ac_sends (
  player_id bigint,
  ip_hash text,
  at timestamptz not null default now()
);
create index if not exists ac_sends_player on public.ac_sends (player_id, at);
create index if not exists ac_sends_ip on public.ac_sends (ip_hash, at);
create table if not exists public.ac_regs (
  ip_hash text,
  kind text not null default 'r',      -- r: a new name, n: a name changed
  at timestamptz not null default now()
);
alter table public.ac_regs add column if not exists kind text not null default 'r';
create index if not exists ac_regs_ip on public.ac_regs (ip_hash, at);

alter table public.ac_players enable row level security;
alter table public.ac_tokens enable row level security;
alter table public.ac_scores enable row level security;
alter table public.ac_sends enable row level security;
alter table public.ac_regs enable row level security;
revoke all on public.ac_players, public.ac_tokens, public.ac_scores, public.ac_sends, public.ac_regs from anon, authenticated, public;

-- ---- helpers (not callable from the browser) ------------------------------------------------------------------------
-- a nickname as it is shown: capitals, the letters A to Z and Ñ and the digits, 3 to 12 of them
create or replace function public.ac_clean_nick(p text) returns text
language sql immutable set search_path = '' as $$
  select upper(translate(trim(coalesce(p, '')), 'ñáéíóúü', 'ÑAEIOUU'))
$$;

-- true when a nickname reads as a rude word, a slur or an insult (also written with digits or doubled letters)
create or replace function public.ac_rude(p text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  n text := upper(coalesce(p, ''));
  lt text; bare text; w text;
  inside text[] := array['PUTA','PUTO','PUTIT','PENDEJ','CABRON','VERGA','CHINGA','CHINGU','MAMADA','MAMAD','MAMON','MIERDA',
    'JOTO','MARICON','MARICA','ZORRA','PERRA','CULER','CULIAO','GILIPOLL','VIOLAD','VIOLAR','PEDOFIL','PEDERAST','NAZI','HITLER',
    'NIGG','NEGRAT','MALPARID','HIJODEPUT','HDP','PTM','CTM','CHUPAMEL','PINCHEPUT','ESTUPID','IDIOTA','IMBECIL','RETRAS',
    'SUBNORMAL','PUNET','PANOCH','PITOTE','SEXO','PORN','XXX','FUCK','SHIT','BITCH','CUNT','PUSSY',
    'FAGG','FAGOT','RETARD','WHORE','SLUT','RAPIST','NIGGER','KKK','PENDJ','PNDJ','CHNG','MRD','VRG'];
  edge text[] := array['CULO','CACA','PITO','PENE','ANAL','SEX','DICK','COCK','FAG','TETA','TETAS','NALGA','CHICHI',
    'PIJA','POLLA','COJON','COGER','VERG','PUNAL','PINCHE','NACO','INDIO','MONGOL','NIGER'];
begin
  -- everyday words that hold a rude one inside (COMPUTADORA, DISPUTA) don't count
  n := regexp_replace(n, 'COMPUT|DISPUT|IMPUT|DIPUTAD|REPUTAC|CALCUL|MOLECUL|VEHICUL|PELICUL|CURRICUL|ESCULO', '', 'g');
  lt := translate(n, 'Ñ01345789@$', 'NOIEASTBGAS');
  lt := regexp_replace(lt, '[^A-Z]', '', 'g');
  lt := regexp_replace(lt, '([A-Z])\1+', '\1', 'g');           -- PUUUTO -> PUTO
  bare := regexp_replace(translate(n, 'Ñ', 'N'), '[^A-Z]', '', 'g');
  bare := regexp_replace(bare, '([A-Z])\1+', '\1', 'g');
  foreach w in array inside loop
    w := translate(w, 'Ñ', 'N');
    if position(w in lt) > 0 or position(w in bare) > 0 then return true; end if;
  end loop;
  foreach w in array edge loop
    w := translate(w, 'Ñ', 'N');
    if bare = w or lt = w or bare like w || '%' or bare like '%' || w or lt like w || '%' or lt like '%' || w then return true; end if;
  end loop;
  return false;
end $$;

-- who is calling, as a hash of their connection's address (to slow down floods), or '' when it can't be told
create or replace function public.ac_ip() returns text
language plpgsql stable set search_path = '' as $$
declare h json; ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  if h is null then return ''; end if;
  ip := coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), '');
  if trim(ip) = '' then return ''; end if;
  return encode(extensions.digest('aplasta-ciudad|' || trim(ip), 'sha256'), 'hex');
end $$;

create or replace function public.ac_hash(p text) returns text
language sql immutable set search_path = '' as $$ select encode(extensions.digest(coalesce(p, ''), 'sha256'), 'hex') $$;

create or replace function public.ac_new_token(p_player bigint) returns text
language plpgsql volatile set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.ac_tokens (token_hash, player_id) values (public.ac_hash(t), p_player);
  delete from public.ac_tokens where player_id = p_player and token_hash not in
    (select token_hash from public.ac_tokens where player_id = p_player order by created_at desc limit 8);   -- 8 devices at most
  return t;
end $$;

create or replace function public.ac_player_of(p_token text) returns bigint
language sql stable set search_path = '' as $$
  select player_id from public.ac_tokens where token_hash = public.ac_hash(p_token)
$$;

-- the highest score a round of this mode, length and destruction can give, with room to spare for a very good player.
-- A city has about 2,100 blocks; each is worth at most 20 points plus a 6-point building bonus, at a combo of up to x8
-- (about 450,000 for the whole city). The army adds at most a few hundred points a second, and a campaign boss up to
-- 100,000. Nobody can bring the city down in under a minute, and the points follow how much of it fell.
-- The second table (the modes that end in 2) began when the combo changed: a block is worth up to 34 points plus 10, the
-- best round measured made 6,900 points for each 1 % of a city, and a boss pays more with a high combo.
create or replace function public.ac_max_score(p_mode text, p_secs real, p_level int, p_pct real) returns bigint
language sql immutable set search_path = '' as $$
  select case when p_mode like '%2' then
    least(100000 + 20000 * greatest(p_secs, 0), 120000 + 9500 * greatest(least(p_pct, 100), 0))::bigint
    + (1000 * greatest(p_secs, 0))::bigint
    + case when p_mode = 'campaign2' then 2500 * 8 * (1 + coalesce(p_level, 1)) + 120000 else 0 end
  else
    least(
      least(475000, 60000 + 9000 * greatest(p_secs, 0)),
      90000 + 4800 * greatest(least(p_pct, 100), 0))::bigint
    + (600 * greatest(p_secs, 0))::bigint
    + case when p_mode = 'campaign' then 2500 * 8 * (1 + coalesce(p_level, 1)) + 60000 else 0 end
  end
$$;

revoke all on function public.ac_clean_nick(text), public.ac_rude(text), public.ac_ip(), public.ac_hash(text),
  public.ac_new_token(bigint), public.ac_player_of(text), public.ac_max_score(text, real, int, real) from public, anon, authenticated;

-- ---- what the game calls --------------------------------------------------------------------------------------------
-- a player who wants their records on the table writes a name. Gives back a token that the game keeps on this device and
-- sends with each round.
create or replace function public.ac_register(p_nick text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare n text := public.ac_clean_nick(p_nick); ip text := public.ac_ip(); pid bigint;
begin
  if n !~ '^[A-ZÑ0-9]{3,12}$' then return json_build_object('ok', false, 'err', 'nick'); end if;
  if public.ac_rude(n) then return json_build_object('ok', false, 'err', 'rude'); end if;
  if ip <> '' and (select count(*) from public.ac_regs where ip_hash = ip and at > now() - interval '1 hour') >= 8 then
    return json_build_object('ok', false, 'err', 'slow'); end if;
  if (select count(*) from public.ac_regs where kind = 'r' and at > now() - interval '1 minute') >= 40 then
    return json_build_object('ok', false, 'err', 'slow'); end if;
  insert into public.ac_players (nick) values (n) returning id into pid;
  insert into public.ac_regs (ip_hash) values (ip);
  delete from public.ac_regs where at < now() - interval '2 days';
  return json_build_object('ok', true, 'nick', n, 'token', public.ac_new_token(pid));
end $$;

-- a new name for the same player (their records stay)
create or replace function public.ac_rename(p_token text, p_nick text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare n text := public.ac_clean_nick(p_nick); ip text := public.ac_ip(); pid bigint := public.ac_player_of(p_token);
begin
  if pid is null then return json_build_object('ok', false, 'err', 'auth'); end if;
  if n !~ '^[A-ZÑ0-9]{3,12}$' then return json_build_object('ok', false, 'err', 'nick'); end if;
  if public.ac_rude(n) then return json_build_object('ok', false, 'err', 'rude'); end if;
  if ip <> '' and (select count(*) from public.ac_regs where ip_hash = ip and at > now() - interval '1 hour') >= 8 then
    return json_build_object('ok', false, 'err', 'slow'); end if;
  insert into public.ac_regs (ip_hash, kind) values (ip, 'n');
  update public.ac_players set nick = n where id = pid;
  return json_build_object('ok', true, 'nick', n);
end $$;

-- a finished round. Keeps the player's best for that mode and monster (and that day, in the daily challenge) and says
-- where it puts them. 'time2', 'free2', 'daily2' and 'campaign2' are the same modes in the second table, the one since the
-- combo changed; the rows of the first one stay as they are, and a game that was not updated yet still sends to it.
create or replace function public.ac_submit(p_token text, p_mode text, p_monster text, p_score int, p_pct real, p_secs real,
  p_level int default null, p_city int default null, p_day int default 0) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare pid bigint := public.ac_player_of(p_token); ip text := public.ac_ip(); base text := rtrim(coalesce(p_mode, ''), '2'); d int := 0; old int; best int; place bigint; total bigint;
  lo int := to_char((now() at time zone 'utc') - interval '14 hours', 'YYYYMMDD')::int;
  hi int := to_char((now() at time zone 'utc') + interval '14 hours', 'YYYYMMDD')::int;
begin
  if pid is null then return json_build_object('ok', false, 'err', 'auth'); end if;
  if p_mode is null or p_mode not in ('campaign', 'time', 'free', 'daily', 'campaign2', 'time2', 'free2', 'daily2') then return json_build_object('ok', false, 'err', 'mode'); end if;
  if p_monster not in ('reptil', 'cangrejo', 'golem', 'pulpo', 'ala', 'escarabajo', 'gorila') then return json_build_object('ok', false, 'err', 'monster'); end if;
  if p_secs is null or p_secs < 8 or p_secs > (case base when 'free' then 7200 when 'campaign' then 1800 else 420 end) then
    return json_build_object('ok', false, 'err', 'secs'); end if;
  if p_score is null or p_score < 1 or p_score > public.ac_max_score(p_mode, p_secs, p_level, p_pct) then return json_build_object('ok', false, 'err', 'score'); end if;
  if p_pct is null or p_pct < 0 or p_pct > 100 then return json_build_object('ok', false, 'err', 'pct'); end if;
  if base = 'campaign' and (p_level is null or p_level < 1 or p_level > 6) then return json_build_object('ok', false, 'err', 'level'); end if;
  if base = 'daily' then
    d := coalesce(p_day, 0);
    if d < lo or d > hi then return json_build_object('ok', false, 'err', 'day'); end if;
  end if;
  -- how often: a few seconds apart, 6 a minute and 300 a day for a player; 600 a day from one connection
  if exists (select 1 from public.ac_sends where player_id = pid and at > now() - interval '3 seconds')
    or (select count(*) from public.ac_sends where player_id = pid and at > now() - interval '1 minute') >= 6 then
    return json_build_object('ok', false, 'err', 'slow'); end if;
  if (select count(*) from public.ac_sends where player_id = pid and at > now() - interval '1 day') >= 300 then
    return json_build_object('ok', false, 'err', 'limit'); end if;
  if ip <> '' and (select count(*) from public.ac_sends where ip_hash = ip and at > now() - interval '1 day') >= 600 then
    return json_build_object('ok', false, 'err', 'limit'); end if;
  insert into public.ac_sends (player_id, ip_hash) values (pid, ip);
  delete from public.ac_sends where at < now() - interval '2 days';

  select score into old from public.ac_scores where player_id = pid and mode = p_mode and monster = p_monster and day = d;
  if old is null or p_score > old then
    insert into public.ac_scores (player_id, mode, monster, day, score, pct, level, city, secs)
      values (pid, p_mode, p_monster, d, p_score, p_pct, case when base = 'campaign' then p_level end, p_city, p_secs)
      on conflict (player_id, mode, monster, day) do update set score = excluded.score, pct = excluded.pct, level = excluded.level,
        city = excluded.city, secs = excluded.secs, at = now();
  end if;
  -- the player's best in this mode over every monster, and where it places them
  select max(score) into best from public.ac_scores where player_id = pid and mode = p_mode and day = d;
  select count(*) + 1 into place from (select player_id, max(score) s from public.ac_scores where mode = p_mode and day = d group by player_id) t where t.s > best;
  select count(distinct player_id) into total from public.ac_scores where mode = p_mode and day = d;
  return json_build_object('ok', true, 'improved', old is null or p_score > old, 'best', best, 'rank', place, 'total', total);
end $$;

-- a player who wants out: their name, every record and every device's token, gone for good
create or replace function public.ac_forget(p_token text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare pid bigint := public.ac_player_of(p_token);
begin
  if pid is null then return json_build_object('ok', false, 'err', 'auth'); end if;
  delete from public.ac_sends where player_id = pid;
  delete from public.ac_players where id = pid;   -- the scores and the tokens go with it (on delete cascade)
  return json_build_object('ok', true);
end $$;

-- the table: the best 25 players of a mode (each player once, with their best monster), or of one monster, and where
-- the caller stands when they send their token
create or replace function public.ac_board(p_mode text, p_monster text default null, p_day int default 0, p_token text default null) returns json
language plpgsql stable security definer set search_path = '' as $$
declare d int := case when p_mode in ('daily', 'daily2') then coalesce(p_day, 0) else 0 end; mon text := nullif(p_monster, '');
  pid bigint := case when coalesce(p_token, '') = '' then null else public.ac_player_of(p_token) end;
  top json; me json; total bigint; mynick text;
begin
  if p_mode is null or p_mode not in ('campaign', 'time', 'free', 'daily', 'campaign2', 'time2', 'free2', 'daily2') then return json_build_object('ok', false, 'err', 'mode'); end if;
  with best as (
    select distinct on (s.player_id) s.player_id, s.score, s.monster, s.pct, s.level, s.at
    from public.ac_scores s where s.mode = p_mode and s.day = d and (mon is null or s.monster = mon)
    order by s.player_id, s.score desc, s.at asc
  ), ranked as (
    select b.*, rank() over (order by b.score desc) as place, row_number() over (order by b.score desc, b.at asc) as rn from best b
  )
  select
    (select coalesce(json_agg(json_build_object('r', r.place, 'n', p.nick, 's', r.score, 'm', r.monster, 'p', round(r.pct::numeric), 'l', r.level, 'me', coalesce(r.player_id = pid, false)) order by r.rn), '[]'::json)
       from ranked r join public.ac_players p on p.id = r.player_id where r.rn <= 25),
    (select json_build_object('r', r.place, 's', r.score, 'm', r.monster) from ranked r where r.player_id = pid),
    (select count(*) from ranked)
  into top, me, total;
  if pid is not null then select nick into mynick from public.ac_players where id = pid; end if;
  return json_build_object('ok', true, 'top', top, 'me', me, 'total', total, 'nick', mynick, 'signed', pid is not null);
end $$;

revoke all on function public.ac_register(text), public.ac_rename(text, text), public.ac_forget(text),
  public.ac_submit(text, text, text, int, real, real, int, int, int), public.ac_board(text, text, int, text) from public;
grant execute on function public.ac_register(text), public.ac_rename(text, text), public.ac_forget(text),
  public.ac_submit(text, text, text, int, real, real, int, int, int), public.ac_board(text, text, int, text) to anon, authenticated;

-- PostgREST: read the new functions now
notify pgrst, 'reload schema';
