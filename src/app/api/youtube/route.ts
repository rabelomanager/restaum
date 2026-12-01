// Vídeo do YouTube de cada música salva pelo jogador.
// POST /api/youtube  { ids: [id da música no catálogo] }  ->  { ids: (videoId|null)[] }
//
// Primeiro lê os vídeos guardados no banco; só busca na API do YouTube as músicas
// que ainda não têm vídeo (e guarda o resultado). A tarefa diária /api/cron/youtube
// vai preenchendo o catálogo inteiro aos poucos.
import { getMusica } from "@/lib/catalogo";
import { dentroDoLimite, ipDoCliente, mesmaOrigem, muitasRequisicoes } from "@/lib/servidor";
import { resolverVideos, youtubeConfigurado } from "@/lib/youtube";

const MAX_MUSICAS = 60;
const MAX_BUSCAS_POR_PEDIDO = 20; // protege a cota: o resto vem da tarefa diária

export async function POST(req: Request) {
  if (!mesmaOrigem(req)) return Response.json({ erro: "origem não permitida" }, { status: 403 });
  if (!dentroDoLimite(`yt:${ipDoCliente(req)}`, 6, 10 * 60_000)) return muitasRequisicoes();

  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  // Recebe só ids do catálogo: o servidor monta a busca, então ninguém usa a rota
  // para buscar qualquer coisa no YouTube.
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  const musicas = [...new Set(ids)]
    .slice(0, MAX_MUSICAS)
    .map((id) => getMusica(id))
    .filter((m) => m !== undefined);
  if (musicas.length === 0) return Response.json({ erro: "nenhuma música válida" }, { status: 400 });

  const { videos } = await resolverVideos(musicas, youtubeConfigurado() ? MAX_BUSCAS_POR_PEDIDO : 0);
  const resultado = musicas.map((m) => videos.get(m.id) ?? null);
  if (resultado.every((v) => v === null) && !youtubeConfigurado())
    return Response.json({ erro: "YouTube ainda não configurado" }, { status: 501 });
  return Response.json({ ids: resultado }, { headers: { "Cache-Control": "no-store" } });
}
