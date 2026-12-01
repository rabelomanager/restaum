// Busca capa e prévia de 30s de uma música na API pública do Deezer.
// GET /api/faixa?titulo=...&artista=...

type DeezerTrack = {
  title: string;
  preview: string;
  link: string;
  artist: { name: string };
  album: { cover_medium: string; cover_big: string };
};

function limpar(s: string) {
  // remove "(Remix)", "feat. X" etc. para melhorar a busca
  return s
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(feat\.?|featuring|part\.?|participação)\b.*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function artistaPrincipal(a: string) {
  return limpar(a).split(/\s*(?:&|,| e | x | com )\s*/i)[0];
}

async function buscar(q: string): Promise<DeezerTrack | null> {
  const r = await fetch(`https://api.deezer.com/search?limit=1&q=${encodeURIComponent(q)}`, {
    headers: { Accept: "application/json" },
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { data?: DeezerTrack[] };
  return j.data?.[0] ?? null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const titulo = (searchParams.get("titulo") ?? "").slice(0, 200);
  const artista = (searchParams.get("artista") ?? "").slice(0, 200);
  if (!titulo) return Response.json({ erro: "titulo obrigatório" }, { status: 400 });

  try {
    const t = limpar(titulo);
    const a = artistaPrincipal(artista);
    const faixa =
      (await buscar(`artist:"${a}" track:"${t}"`)) ?? (await buscar(`${t} ${a}`)) ?? (await buscar(t));

    const corpo = faixa
      ? {
          capa: faixa.album.cover_big || faixa.album.cover_medium,
          previa: faixa.preview || null,
          link: faixa.link,
        }
      : { capa: null, previa: null, link: null };

    return Response.json(corpo, {
      // A prévia do Deezer é assinada e expira; cache curto na CDN.
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600" },
    });
  } catch {
    return Response.json({ capa: null, previa: null, link: null }, { status: 200 });
  }
}
