// Busca capa e prévia de 30s de uma música na API pública do Deezer.
// GET /api/faixa?id=<id da música no catálogo>
// Só aceita músicas do catálogo: o servidor monta a busca, então a rota não vira um proxy aberto do Deezer.
import { getMusica } from "@/lib/catalogo";
import { dentroDoLimite, ipDoCliente, muitasRequisicoes, urlSegura } from "@/lib/servidor";

type DeezerTrack = {
  title: string;
  preview: string;
  link: string;
  artist: { name: string };
  album: { cover_medium: string; cover_big: string };
};

type Corpo = { capa: string | null; previa: string | null; link: string | null };
const VAZIO: Corpo = { capa: null, previa: null, link: null };
const HOSTS_DEEZER = /(^|\.)(dzcdn\.net|deezer\.com)$/;

// Cache em memória: evita repetir a busca no Deezer (e o bloqueio por excesso de chamadas).
// A prévia é assinada e expira, então guardamos por 30 min.
const cache = new Map<string, { quando: number; corpo: Corpo }>();
const VALIDADE = 30 * 60 * 1000;

function limpar(s: string) {
  // remove "(Remix)", "feat. X" etc. para melhorar a busca
  return s
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(feat\.?|featuring|part\.?|participação)\b.*$/i, " ")
    .replace(/["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function artistaPrincipal(a: string) {
  return limpar(a).split(/\s*(?:&|,| e | x | com )\s*/i)[0];
}

class FalhaDeezer extends Error {}

/** Busca no Deezer; se ele recusar por excesso de chamadas, espera um pouco e tenta mais uma vez. */
async function buscar(q: string): Promise<DeezerTrack | null> {
  try {
    return await buscarUmaVez(q);
  } catch (e) {
    if (!(e instanceof FalhaDeezer)) throw e;
    await new Promise((ok) => setTimeout(ok, 700));
    return buscarUmaVez(q);
  }
}

async function buscarUmaVez(q: string): Promise<DeezerTrack | null> {
  const r = await fetch(`https://api.deezer.com/search?limit=1&q=${encodeURIComponent(q)}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new FalhaDeezer(`HTTP ${r.status}`);
  const j = (await r.json()) as { data?: DeezerTrack[]; error?: unknown };
  // O Deezer avisa excesso de chamadas com status 200 e { error } no corpo.
  if (j.error) throw new FalhaDeezer("erro do Deezer");
  return j.data?.[0] ?? null;
}

export async function GET(req: Request) {
  if (!dentroDoLimite(`faixa:${ipDoCliente(req)}`, 120, 60_000)) return muitasRequisicoes();

  const chave = new URL(req.url).searchParams.get("id") ?? "";
  const musica = getMusica(chave);
  if (!musica) return Response.json({ erro: "música não encontrada" }, { status: 404 });
  const { titulo, artista } = musica;
  const guardado = cache.get(chave);
  const cabecalhos = { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=300" };
  if (guardado && Date.now() - guardado.quando < VALIDADE) return Response.json(guardado.corpo, { headers: cabecalhos });

  try {
    const t = limpar(titulo);
    const a = artistaPrincipal(artista);
    const faixa = (await buscar(`artist:"${a}" track:"${t}"`)) ?? (await buscar(`${t} ${a}`)) ?? (await buscar(t));

    const corpo: Corpo = faixa
      ? {
          capa: urlSegura(faixa.album.cover_big || faixa.album.cover_medium, HOSTS_DEEZER),
          previa: urlSegura(faixa.preview, HOSTS_DEEZER),
          link: urlSegura(faixa.link, HOSTS_DEEZER),
        }
      : VAZIO;

    cache.set(chave, { quando: Date.now(), corpo });
    if (cache.size > 3000) cache.delete(cache.keys().next().value!);
    return Response.json(corpo, { headers: cabecalhos });
  } catch {
    return Response.json(VAZIO, { headers: { "Cache-Control": "no-store" } });
  }
}
