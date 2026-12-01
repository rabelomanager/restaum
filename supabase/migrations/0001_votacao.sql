-- Resta Um: votação de músicas
-- Rode este arquivo no SQL Editor do Supabase (ou via `supabase db push`).
--
-- Modelo: votação anônima. Cada aparelho tem um UUID gerado no navegador e
-- pode ter 1 voto por (módulo, ano), e votar de novo troca o voto.
-- As tabelas ficam fechadas (RLS sem políticas); o site só fala com o banco
-- pelas funções abaixo, que validam os dados.

create table if not exists public.votos (
  id            bigint generated always as identity primary key,
  modulo        text        not null check (char_length(modulo) between 1 and 40),
  ano           smallint    not null check (ano between 1900 and 2100),
  musica_id     text        not null check (char_length(musica_id) between 1 and 160),
  dispositivo   uuid        not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (modulo, ano, dispositivo)
);
create index if not exists votos_modulo_ano_idx on public.votos (modulo, ano, musica_id);

create table if not exists public.mata_mata (
  id            bigint generated always as identity primary key,
  modulo        text        not null check (char_length(modulo) between 1 and 40),
  dispositivo   uuid        not null,
  campeao_id    text        not null check (char_length(campeao_id) between 1 and 160),
  campeao_ano   smallint    not null,
  participantes smallint    not null,
  rodadas       jsonb       not null,
  criado_em     timestamptz not null default now(),
  unique (modulo, dispositivo)
);
create index if not exists mata_mata_modulo_idx on public.mata_mata (modulo, campeao_id);

alter table public.votos     enable row level security;
alter table public.mata_mata enable row level security;
-- (sem políticas = ninguém lê/escreve direto com a chave anon)

-- ── Escrita ───────────────────────────────────────────────────────
create or replace function public.votar(p_modulo text, p_ano int, p_musica_id text, p_dispositivo uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.votos (modulo, ano, musica_id, dispositivo)
  values (p_modulo, p_ano, p_musica_id, p_dispositivo)
  on conflict (modulo, ano, dispositivo)
  do update set musica_id = excluded.musica_id, atualizado_em = now();
$$;

create or replace function public.registrar_mata_mata(
  p_modulo text, p_dispositivo uuid, p_campeao_id text, p_campeao_ano int, p_participantes int, p_rodadas jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_column_size(p_rodadas) > 65536 then
    raise exception 'chaveamento grande demais';
  end if;
  insert into public.mata_mata (modulo, dispositivo, campeao_id, campeao_ano, participantes, rodadas)
  values (p_modulo, p_dispositivo, p_campeao_id, p_campeao_ano, p_participantes, p_rodadas)
  on conflict (modulo, dispositivo)
  do update set campeao_id = excluded.campeao_id, campeao_ano = excluded.campeao_ano,
                participantes = excluded.participantes, rodadas = excluded.rodadas, criado_em = now();
end;
$$;

-- ── Leitura (só agregados) ────────────────────────────────────────
create or replace function public.totais_do_ano(p_modulo text, p_ano int)
returns table (musica_id text, total int)
language sql stable
security definer
set search_path = ''
as $$
  select v.musica_id, count(*)::int
  from public.votos v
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
  where m.modulo = p_modulo
  group by m.campeao_id
  order by 2 desc, 1;
$$;

-- ── Permissões ────────────────────────────────────────────────────
revoke all on function public.votar(text, int, text, uuid) from public;
revoke all on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) from public;
revoke all on function public.totais_do_ano(text, int) from public;
revoke all on function public.totais_do_modulo(text) from public;
revoke all on function public.ranking_mata_mata(text) from public;

grant execute on function public.votar(text, int, text, uuid) to anon, authenticated;
grant execute on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) to anon, authenticated;
grant execute on function public.totais_do_ano(text, int) to anon, authenticated;
grant execute on function public.totais_do_modulo(text) to anon, authenticated;
grant execute on function public.ranking_mata_mata(text) to anon, authenticated;
