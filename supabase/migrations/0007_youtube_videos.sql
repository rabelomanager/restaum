-- Resta Um: guarda o vídeo do YouTube de cada música.
-- Cada música é buscada na API do YouTube no máximo uma vez; depois o ID sai daqui.
-- Leitura é pública (só ids). Escrita só pelo servidor (service_role), para ninguém
-- trocar o vídeo de uma música.

create table if not exists privado.youtube_videos (
  musica_id  text primary key,
  video_id   text check (video_id is null or video_id ~ '^[A-Za-z0-9_-]{11}$'),
  buscado_em timestamptz not null default now()
);
alter table privado.youtube_videos enable row level security;

-- Leitura: vídeos de até 100 músicas por chamada.
create or replace function public.videos_youtube(p_ids text[])
returns table (musica_id text, video_id text)
language sql stable
security definer
set search_path = ''
as $$
  select v.musica_id, v.video_id
  from privado.youtube_videos v
  where v.musica_id = any (p_ids[1:100]);
$$;

-- Escrita: só o servidor.
create or replace function public.salvar_video_youtube(p_musica_id text, p_video_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into privado.youtube_videos (musica_id, video_id)
  values (p_musica_id, p_video_id)
  on conflict (musica_id) do update set video_id = excluded.video_id, buscado_em = now();
$$;

-- Músicas do catálogo que ainda não foram buscadas (para a tarefa diária).
create or replace function public.musicas_sem_video(p_limite int)
returns table (musica_id text)
language sql stable
security definer
set search_path = ''
as $$
  select distinct c.musica_id
  from privado.catalogo_modulo c
  left join privado.youtube_videos v on v.musica_id = c.musica_id
  where v.musica_id is null
  order by 1
  limit least(greatest(p_limite, 0), 200);
$$;

revoke all on function public.videos_youtube(text[]) from public;
grant execute on function public.videos_youtube(text[]) to anon, authenticated, service_role;

revoke all on function public.salvar_video_youtube(text, text) from public, anon, authenticated;
grant execute on function public.salvar_video_youtube(text, text) to service_role;

revoke all on function public.musicas_sem_video(int) from public, anon, authenticated;
grant execute on function public.musicas_sem_video(int) to service_role;
