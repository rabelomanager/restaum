-- Resta Um: endurecimento da votação.
-- 1. Só aceita votos para músicas do catálogo (privado.catalogo, preenchido pela 0003).
-- 2. Limita votos e aparelhos novos por IP (guarda só um hash do IP, nunca o IP).
-- 3. Valida o mata-mata: a campeã precisa ser uma música que o aparelho salvou.
-- O schema "privado" não é exposto pela API do Supabase.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table if not exists privado.modulos (
  slug   text primary key,
  origem text not null check (origem in ('internacional', 'brasil'))
);
insert into privado.modulos (slug, origem) values
  ('internacionais', 'internacional'),
  ('brasileiras', 'brasil')
on conflict (slug) do update set origem = excluded.origem;

create table if not exists privado.catalogo (
  musica_id text primary key,
  ano       smallint not null,
  origem    text not null check (origem in ('internacional', 'brasil'))
);

-- Sal aleatório para o hash do IP (gerado uma vez, fica só no banco).
create table if not exists privado.config (
  chave text primary key,
  valor text not null
);
insert into privado.config (chave, valor)
values ('sal_ip', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (chave) do nothing;

-- Camada extra: RLS ligado e sem políticas (só as funções security definer acessam).
alter table privado.modulos  enable row level security;
alter table privado.catalogo enable row level security;
alter table privado.config   enable row level security;

alter table public.votos     add column if not exists ip_hash text;
alter table public.mata_mata add column if not exists ip_hash text;
create index if not exists votos_ip_idx     on public.votos (ip_hash, atualizado_em);
create index if not exists mata_mata_ip_idx on public.mata_mata (ip_hash, criado_em);

-- Hash do IP de quem chamou a API (o Supabase repassa os headers da requisição).
create or replace function privado.ip_hash()
returns text
language sql stable
security definer
set search_path = ''
as $$
  with h as (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json as j)
  select encode(
    extensions.digest(
      coalesce(
        nullif(h.j->>'cf-connecting-ip', ''),
        nullif(h.j->>'x-real-ip', ''),
        nullif(split_part(h.j->>'x-forwarded-for', ',', 1), ''),
        'sem-ip'
      ) || (select valor from privado.config where chave = 'sal_ip'),
      'sha256'
    ),
    'hex'
  )
  from h;
$$;

-- ── Voto ──────────────────────────────────────────────────────────
create or replace function public.votar(p_modulo text, p_ano int, p_musica_id text, p_dispositivo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ip text := privado.ip_hash();
  v_origem text;
begin
  select origem into v_origem from privado.modulos where slug = p_modulo;
  if v_origem is null then
    raise exception 'módulo inválido' using errcode = '22023';
  end if;

  if not exists (
    select 1 from privado.catalogo c
    where c.musica_id = p_musica_id and c.ano = p_ano and c.origem = v_origem
  ) then
    raise exception 'música inválida' using errcode = '22023';
  end if;

  -- Até 300 votos por IP por hora (um jogo completo tem 56).
  if (select count(*) from public.votos where ip_hash = v_ip and atualizado_em > now() - interval '1 hour') >= 300 then
    raise exception 'muitos votos deste endereço, tente mais tarde' using errcode = '53400';
  end if;

  -- Até 15 aparelhos diferentes por IP por dia (casas e redes compartilhadas continuam jogando,
  -- mas não dá para inventar aparelhos sem fim para encher o placar).
  if not exists (select 1 from public.votos where dispositivo = p_dispositivo and ip_hash = v_ip)
     and (select count(distinct dispositivo) from public.votos
          where ip_hash = v_ip and criado_em > now() - interval '1 day') >= 15 then
    raise exception 'muitos aparelhos deste endereço hoje' using errcode = '53400';
  end if;

  insert into public.votos (modulo, ano, musica_id, dispositivo, ip_hash)
  values (p_modulo, p_ano, p_musica_id, p_dispositivo, v_ip)
  on conflict (modulo, ano, dispositivo)
  do update set musica_id = excluded.musica_id, atualizado_em = now(), ip_hash = excluded.ip_hash;
end;
$$;

-- ── Mata-mata ─────────────────────────────────────────────────────
create or replace function public.registrar_mata_mata(
  p_modulo text, p_dispositivo uuid, p_campeao_id text, p_campeao_ano int, p_participantes int, p_rodadas jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ip text := privado.ip_hash();
  v_participantes int;
begin
  if not exists (select 1 from privado.modulos where slug = p_modulo) then
    raise exception 'módulo inválido' using errcode = '22023';
  end if;

  -- A campeã precisa ser uma música que este aparelho salvou neste módulo.
  if not exists (
    select 1 from public.votos
    where dispositivo = p_dispositivo and modulo = p_modulo
      and musica_id = p_campeao_id and ano = p_campeao_ano
  ) then
    raise exception 'campeã inválida' using errcode = '22023';
  end if;

  -- Conta os participantes pelo que está no banco, não pelo que o navegador mandou.
  select count(*) into v_participantes from public.votos where dispositivo = p_dispositivo and modulo = p_modulo;
  if v_participantes < 2 then
    raise exception 'mata-mata precisa de pelo menos 2 músicas' using errcode = '22023';
  end if;

  if pg_column_size(p_rodadas) > 16384 or jsonb_typeof(p_rodadas) <> 'array' then
    raise exception 'chaveamento inválido' using errcode = '22023';
  end if;

  if (select count(*) from public.mata_mata where ip_hash = v_ip and criado_em > now() - interval '1 hour') >= 30 then
    raise exception 'muitos mata-matas deste endereço, tente mais tarde' using errcode = '53400';
  end if;

  insert into public.mata_mata (modulo, dispositivo, campeao_id, campeao_ano, participantes, rodadas, ip_hash)
  values (p_modulo, p_dispositivo, p_campeao_id, p_campeao_ano, v_participantes, p_rodadas, v_ip)
  on conflict (modulo, dispositivo)
  do update set campeao_id = excluded.campeao_id, campeao_ano = excluded.campeao_ano,
                participantes = excluded.participantes, rodadas = excluded.rodadas,
                ip_hash = excluded.ip_hash, criado_em = now();
end;
$$;

-- ── Leitura: só músicas do catálogo entram nos placares ───────────
create or replace function public.totais_do_ano(p_modulo text, p_ano int)
returns table (musica_id text, total int)
language sql stable
security definer
set search_path = ''
as $$
  select v.musica_id, count(*)::int
  from public.votos v
  join privado.catalogo c on c.musica_id = v.musica_id
  where v.modulo = p_modulo and v.ano = p_ano
  group by v.musica_id;
$$;

create or replace function public.totais_do_modulo(p_modulo text)
returns table (musica_id text, total int)
language sql stable
security definer
set search_path = ''
as $$
  select v.musica_id, count(*)::int
  from public.votos v
  join privado.catalogo c on c.musica_id = v.musica_id
  where v.modulo = p_modulo
  group by v.musica_id;
$$;

create or replace function public.ranking_mata_mata(p_modulo text)
returns table (musica_id text, vitorias int)
language sql stable
security definer
set search_path = ''
as $$
  select m.campeao_id, count(*)::int
  from public.mata_mata m
  join privado.catalogo c on c.musica_id = m.campeao_id
  where m.modulo = p_modulo
  group by m.campeao_id
  order by 2 desc, 1
  limit 200;
$$;

revoke all on function privado.ip_hash() from public, anon, authenticated;
revoke all on function public.votar(text, int, text, uuid) from public;
revoke all on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) from public;
grant execute on function public.votar(text, int, text, uuid) to anon, authenticated;
grant execute on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) to anon, authenticated;
