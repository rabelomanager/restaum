-- Resta Um: sem limite de votos por IP. Cada pessoa joga quantas vezes quiser.
-- Continua valendo: só músicas do catálogo, 1 voto por aparelho em cada ano
-- (jogar de novo troca o voto) e a campeã do mata-mata precisa ter sido salva.
-- Como o IP não é mais usado, o hash dele deixa de ser guardado.

create or replace function public.votar(p_modulo text, p_ano int, p_musica_id text, p_dispositivo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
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

  insert into public.votos (modulo, ano, musica_id, dispositivo)
  values (p_modulo, p_ano, p_musica_id, p_dispositivo)
  on conflict (modulo, ano, dispositivo)
  do update set musica_id = excluded.musica_id, atualizado_em = now();
end;
$$;

create or replace function public.registrar_mata_mata(
  p_modulo text, p_dispositivo uuid, p_campeao_id text, p_campeao_ano int, p_participantes int, p_rodadas jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participantes int;
begin
  if not exists (select 1 from privado.modulos where slug = p_modulo) then
    raise exception 'módulo inválido' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.votos
    where dispositivo = p_dispositivo and modulo = p_modulo
      and musica_id = p_campeao_id and ano = p_campeao_ano
  ) then
    raise exception 'campeã inválida' using errcode = '22023';
  end if;

  select count(*) into v_participantes from public.votos where dispositivo = p_dispositivo and modulo = p_modulo;
  if v_participantes < 2 then
    raise exception 'mata-mata precisa de pelo menos 2 músicas' using errcode = '22023';
  end if;

  if pg_column_size(p_rodadas) > 16384 or jsonb_typeof(p_rodadas) <> 'array' then
    raise exception 'chaveamento inválido' using errcode = '22023';
  end if;

  insert into public.mata_mata (modulo, dispositivo, campeao_id, campeao_ano, participantes, rodadas)
  values (p_modulo, p_dispositivo, p_campeao_id, p_campeao_ano, v_participantes, p_rodadas)
  on conflict (modulo, dispositivo)
  do update set campeao_id = excluded.campeao_id, campeao_ano = excluded.campeao_ano,
                participantes = excluded.participantes, rodadas = excluded.rodadas, criado_em = now();
end;
$$;

drop index if exists public.votos_ip_idx;
drop index if exists public.mata_mata_ip_idx;
alter table public.votos     drop column if exists ip_hash;
alter table public.mata_mata drop column if exists ip_hash;
drop function if exists privado.ip_hash();
delete from privado.config where chave = 'sal_ip';

revoke all on function public.votar(text, int, text, uuid) from public;
revoke all on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) from public;
grant execute on function public.votar(text, int, text, uuid) to anon, authenticated;
grant execute on function public.registrar_mata_mata(text, uuid, text, int, int, jsonb) to anon, authenticated;
