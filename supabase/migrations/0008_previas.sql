-- Resta Um: prévia (30 s) e capa de cada música, guardadas para o jogo não depender
-- de buscas no Deezer/Apple na hora de tocar. Os links da Apple não expiram.
-- Leitura é pública (só links). Escrita só pelo servidor (service_role).
-- A tarefa diária (04:00, horário de Brasília) confere os links e troca os quebrados.

create table if not exists privado.previas (
  musica_id     text primary key,
  previa        text not null check (previa ~ '^https://audio-ssl\.itunes\.apple\.com/'),
  capa          text check (capa is null or capa ~ '^https://[a-z0-9-]+\.mzstatic\.com/'),
  link          text check (link is null or link ~ '^https://music\.apple\.com/'),
  verificado_em timestamptz not null default now()
);
alter table privado.previas enable row level security;

-- Leitura: todas de uma vez (são ~1.100 linhas curtas; o servidor guarda em memória).
create or replace function public.previas_guardadas()
returns table (musica_id text, previa text, capa text, link text)
language sql stable
security definer
set search_path = ''
as $$
  select p.musica_id, p.previa, p.capa, p.link from privado.previas p;
$$;

-- Escrita: só o servidor, e só para músicas do catálogo.
create or replace function public.salvar_previa(p_musica_id text, p_previa text, p_capa text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into privado.previas (musica_id, previa, capa, link)
  select p_musica_id, p_previa, p_capa, p_link
  where exists (select 1 from privado.catalogo_modulo c where c.musica_id = p_musica_id)
  on conflict (musica_id) do update
    set previa = excluded.previa, capa = excluded.capa, link = excluded.link, verificado_em = now();
$$;

-- Marca como conferidas as prévias que responderam bem na tarefa diária.
create or replace function public.marcar_previas_verificadas(p_ids text[])
returns void
language sql
security definer
set search_path = ''
as $$
  update privado.previas set verificado_em = now() where musica_id = any (p_ids);
$$;

-- Tira uma prévia quebrada que não tem substituta (o site volta a buscar no Deezer).
create or replace function public.remover_previa(p_musica_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from privado.previas where musica_id = p_musica_id;
$$;

-- Músicas do catálogo sem prévia guardada (a tarefa diária tenta achar).
create or replace function public.musicas_sem_previa(p_limite int)
returns table (musica_id text)
language sql stable
security definer
set search_path = ''
as $$
  select distinct c.musica_id
  from privado.catalogo_modulo c
  left join privado.previas p on p.musica_id = c.musica_id
  where p.musica_id is null
  order by 1
  limit least(greatest(p_limite, 0), 200);
$$;

revoke all on function public.previas_guardadas() from public;
grant execute on function public.previas_guardadas() to anon, authenticated, service_role;

revoke all on function public.salvar_previa(text, text, text, text) from public, anon, authenticated;
grant execute on function public.salvar_previa(text, text, text, text) to service_role;

revoke all on function public.marcar_previas_verificadas(text[]) from public, anon, authenticated;
grant execute on function public.marcar_previas_verificadas(text[]) to service_role;

revoke all on function public.remover_previa(text) from public, anon, authenticated;
grant execute on function public.remover_previa(text) to service_role;

revoke all on function public.musicas_sem_previa(int) from public, anon, authenticated;
grant execute on function public.musicas_sem_previa(int) to service_role;
