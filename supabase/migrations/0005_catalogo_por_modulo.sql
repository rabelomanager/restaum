-- Resta Um: módulos por estilo.
-- O voto passa a ser validado por módulo: a música precisa estar na lista daquele módulo
-- (privado.catalogo_modulo, preenchida pela 0006). Substitui privado.catalogo.

create table if not exists privado.catalogo_modulo (
  modulo    text not null,
  musica_id text not null,
  ano       smallint not null,
  primary key (modulo, musica_id)
);
alter table privado.catalogo_modulo enable row level security;

create or replace function public.votar(p_modulo text, p_ano int, p_musica_id text, p_dispositivo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from privado.modulos where slug = p_modulo) then
    raise exception 'módulo inválido' using errcode = '22023';
  end if;

  if not exists (
    select 1 from privado.catalogo_modulo c
    where c.modulo = p_modulo and c.musica_id = p_musica_id and c.ano = p_ano
  ) then
    raise exception 'música inválida' using errcode = '22023';
  end if;

  insert into public.votos (modulo, ano, musica_id, dispositivo)
  values (p_modulo, p_ano, p_musica_id, p_dispositivo)
  on conflict (modulo, ano, dispositivo)
  do update set musica_id = excluded.musica_id, atualizado_em = now();
end;
$$;

create or replace function public.totais_do_ano(p_modulo text, p_ano int)
returns table (musica_id text, total int)
language sql stable
security definer
set search_path = ''
as $$
  select v.musica_id, count(*)::int
  from public.votos v
  join privado.catalogo_modulo c on c.modulo = v.modulo and c.musica_id = v.musica_id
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
  join privado.catalogo_modulo c on c.modulo = v.modulo and c.musica_id = v.musica_id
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
  join privado.catalogo_modulo c on c.modulo = m.modulo and c.musica_id = m.campeao_id
  where m.modulo = p_modulo
  group by m.campeao_id
  order by 2 desc, 1
  limit 200;
$$;

drop table if exists privado.catalogo;

revoke all on function public.votar(text, int, text, uuid) from public;
grant execute on function public.votar(text, int, text, uuid) to anon, authenticated;
