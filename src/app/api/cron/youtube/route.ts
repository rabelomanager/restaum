// Tarefa diária (Vercel Schedules, "youtube-videos" no vercel.json): busca o vídeo do YouTube das
// músicas do catálogo que ainda não têm, até ~90 por dia (9.000 da cota de 10.000).
// Só roda com o cabeçalho Authorization: Bearer <CRON_SECRET>, que o Vercel envia.
import { timingSafeEqual } from "node:crypto";
import { getMusica } from "@/lib/catalogo";
import { musicasSemVideo, resolverVideos, youtubeConfigurado } from "@/lib/youtube";

export const maxDuration = 60;

const POR_DIA = 90;

function autorizado(req: Request): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || segredo.length < 16) return false;
  const recebido = Buffer.from(req.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${segredo}`);
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function GET(req: Request) {
  if (!autorizado(req)) return Response.json({ erro: "não autorizado" }, { status: 401 });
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
