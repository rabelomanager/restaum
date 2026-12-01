// Resolve o ID do vídeo no YouTube para uma lista de músicas.
// POST /api/youtube  { musicas: [{ titulo, artista }] }  ->  { ids: (string|null)[] }
// Requer YOUTUBE_API_KEY (YouTube Data API v3). Sem a chave, responde 501.
// Cada busca custa 100 unidades da cota diária (10.000 grátis), por isso o
// resultado é cacheado em memória na instância.

const cache = new Map<string, string | null>();

async function buscarId(titulo: string, artista: string, chave: string): Promise<string | null> {
  const q = `${artista} ${titulo}`.trim();
  if (cache.has(q)) return cache.get(q)!;
  const url =
    "https://www.googleapis.com/youtube/v3/search?part=id&type=video&maxResults=1&videoCategoryId=10" +
    `&q=${encodeURIComponent(q)}&key=${chave}`;
  const r = await fetch(url);
  if (!r.ok) return null;
  const j = (await r.json()) as { items?: { id: { videoId: string } }[] };
  const id = j.items?.[0]?.id.videoId ?? null;
  cache.set(q, id);
  return id;
}

export async function POST(req: Request) {
  const chave = process.env.YOUTUBE_API_KEY;
  if (!chave) return Response.json({ erro: "YOUTUBE_API_KEY não configurada" }, { status: 501 });

  const body = (await req.json().catch(() => null)) as { musicas?: { titulo: string; artista: string }[] } | null;
  const musicas = (body?.musicas ?? []).slice(0, 100);
  const ids: (string | null)[] = [];
  for (const m of musicas) ids.push(await buscarId(String(m.titulo).slice(0, 200), String(m.artista).slice(0, 200), chave));
  return Response.json({ ids });
}
