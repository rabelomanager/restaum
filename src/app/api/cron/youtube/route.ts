// Tarefa diária (Vercel Schedules, "youtube-videos" no vercel.json): busca o vídeo do YouTube das
// músicas do catálogo que ainda não têm, até ~90 por dia (9.000 da cota de 10.000).
// Só roda com o cabeçalho Authorization: Bearer <CRON_SECRET>, que o Vercel envia.
import { getMusica } from "@/lib/catalogo";
import { tarefaAutorizada } from "@/lib/servidor";
import { musicasSemVideo, resolverVideos, youtubeConfigurado } from "@/lib/youtube";

export const maxDuration = 60;

const POR_DIA = 90;

export async function GET(req: Request) {
  if (!tarefaAutorizada(req)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  if (!youtubeConfigurado()) return Response.json({ erro: "YOUTUBE_API_KEY ausente" }, { status: 501 });

  const ids = await musicasSemVideo(POR_DIA);
  const musicas = ids.map((id) => getMusica(id)).filter((m) => m !== undefined);
  const { videos, buscadas, cotaEsgotada } = await resolverVideos(musicas, POR_DIA, "cron");
  const encontrados = musicas.filter((m) => videos.get(m.id)).length;

  return Response.json(
    { pendentesNoLote: ids.length, buscadas, encontrados, cotaEsgotada },
    { headers: { "Cache-Control": "no-store" } },
  );
}
