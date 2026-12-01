// Resolve o ID do vídeo no YouTube para uma lista de músicas.
// POST /api/youtube  { musicas: [{ titulo, artista }] }  ->  { ids: (string|null)[] }
// Requer YOUTUBE_API_KEY (YouTube Data API v3). Sem a chave, responde 501.
//
// Cada busca custa 100 unidades da cota diária (10.000 grátis). Para ninguém
// esgotar a cota: só aceita chamadas do próprio site, no máximo 60 músicas por
// pedido, poucos pedidos por IP e resultado guardado em cache.
import { getMusica } from "@/lib/catalogo";
import { dentroDoLimite, ipDoCliente, mesmaOrigem, muitasRequisicoes } from "@/lib/servidor";

const MAX_MUSICAS = 60;
const cache = new Map<string, string | null>();

async function buscarId(titulo: string, artista: string, chave: string): Promise<string | null> {
  const q = `${artista} ${titulo}`.trim();
  if (cache.has(q)) return cache.get(q)!;
  const url =
    "https://www.googleapis.com/youtube/v3/search?part=id&type=video&maxResults=1&videoCategoryId=10" +
    `&q=${encodeURIComponent(q)}&key=${encodeURIComponent(chave)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const j = (await r.json()) as { items?: { id: { videoId: string } }[] };
  const id = j.items?.[0]?.id.videoId ?? null;
  // só aceita IDs no formato do YouTube
  const valido = id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  cache.set(q, valido);
  return valido;
}

export async function POST(req: Request) {
  if (!mesmaOrigem(req)) return Response.json({ erro: "origem não permitida" }, { status: 403 });

  const chave = process.env.YOUTUBE_API_KEY;
  if (!chave) return Response.json({ erro: "YouTube ainda não configurado" }, { status: 501 });

  if (!dentroDoLimite(`yt:${ipDoCliente(req)}`, 3, 10 * 60_000)) return muitasRequisicoes();

  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  // Recebe só ids do catálogo: o servidor monta a busca, então ninguém usa a
  // rota para buscar qualquer coisa no YouTube.
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  const musicas = [...new Set(ids)]
    .slice(0, MAX_MUSICAS)
    .map((id) => getMusica(id))
    .filter((m) => m !== undefined);
  if (musicas.length === 0) return Response.json({ erro: "nenhuma música válida" }, { status: 400 });

  const resultado: (string | null)[] = [];
  for (const m of musicas) resultado.push(await buscarId(m.titulo, m.artista, chave));
  return Response.json({ ids: resultado }, { headers: { "Cache-Control": "no-store" } });
}
