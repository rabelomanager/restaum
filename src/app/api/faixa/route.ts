// Busca capa e prévia de 30s de uma música: primeiro no Deezer, e na Apple (iTunes) como reserva.
// GET /api/faixa?id=<id da música no catálogo>
// Só aceita músicas do catálogo: o servidor monta a busca, então a rota não vira um proxy aberto.
import { getMusica } from "@/lib/catalogo";
import { dentroDoLimite, ipDoCliente, muitasRequisicoes, urlSegura } from "@/lib/servidor";
import type { Musica } from "@/lib/tipos";

type DeezerTrack = {
  title: string;
  preview: string;
  link: string;
  artist: { name: string };
  album: { cover_medium: string; cover_big: string };
};

type AppleTrack = { artistName: string; previewUrl?: string; artworkUrl100?: string; trackViewUrl?: string };

type Corpo = { capa: string | null; previa: string | null; link: string | null };
const VAZIO: Corpo = { capa: null, previa: null, link: null };
const HOSTS_DEEZER = /(^|\.)(dzcdn\.net|deezer\.com)$/;
const HOSTS_APPLE = /(^|\.)(mzstatic\.com|audio-ssl\.itunes\.apple\.com|music\.apple\.com)$/;

// Cache em memória: evita repetir buscas (e o bloqueio por excesso de chamadas).
// O link da prévia do Deezer é assinado e vale cerca de 1 h. Somando este cache (20 min),
// o da CDN (10 min + 5) e o do navegador (20 min), o link entregue nunca chega a vencer.
const cache = new Map<string, { quando: number; corpo: Corpo }>();
const VALIDADE = 20 * 60 * 1000;
const CABECALHOS = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" };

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

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

class FalhaBusca extends Error {}

/** Tenta de novo uma vez, depois de uma pausa, se o serviço recusar por excesso de chamadas. */
async function comRetentativa<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (!(e instanceof FalhaBusca)) throw e;
    await new Promise((ok) => setTimeout(ok, 700));
    return f();
  }
}

// ── Deezer ────────────────────────────────────────────────────────
async function buscarDeezer(q: string): Promise<DeezerTrack | null> {
  const r = await fetch(`https://api.deezer.com/search?limit=1&q=${encodeURIComponent(q)}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new FalhaBusca(`Deezer HTTP ${r.status}`);
  const j = (await r.json()) as { data?: DeezerTrack[]; error?: unknown };
  // O Deezer avisa excesso de chamadas com status 200 e { error } no corpo.
  if (j.error) throw new FalhaBusca("erro do Deezer");
  return j.data?.[0] ?? null;
}

async function viaDeezer(m: Musica): Promise<Corpo> {
  const t = limpar(m.titulo);
  const a = artistaPrincipal(m.artista);
  const buscar = (q: string) => comRetentativa(() => buscarDeezer(q));
  const faixa = (await buscar(`artist:"${a}" track:"${t}"`)) ?? (await buscar(`${t} ${a}`)) ?? (await buscar(t));
  if (!faixa) return VAZIO;
  return {
    capa: urlSegura(faixa.album.cover_big || faixa.album.cover_medium, HOSTS_DEEZER),
    previa: urlSegura(faixa.preview, HOSTS_DEEZER),
    link: urlSegura(faixa.link, HOSTS_DEEZER),
  };
}

// ── Apple (iTunes Search API, pública e sem chave; o link da prévia não expira) ──
async function viaApple(m: Musica): Promise<Corpo> {
  const a = artistaPrincipal(m.artista);
  const pais = m.origem === "brasil" ? "BR" : "US";
  const url =
    `https://itunes.apple.com/search?media=music&entity=song&limit=5&country=${pais}` +
    `&term=${encodeURIComponent(`${a} ${limpar(m.titulo)}`)}`;
  const r = await comRetentativa(async () => {
    const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (resp.status === 403 || resp.status === 429) throw new FalhaBusca(`Apple HTTP ${resp.status}`);
    return resp;
  });
  if (!r.ok) return VAZIO;
  const j = (await r.json()) as { results?: AppleTrack[] };
  const lista = (j.results ?? []).filter((x) => x.previewUrl);
  // prefere o resultado do mesmo artista
  const faixa = lista.find((x) => normal(x.artistName).includes(normal(a))) ?? lista[0];
  if (!faixa) return VAZIO;
  return {
    capa: urlSegura(faixa.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x600bb."), HOSTS_APPLE),
    previa: urlSegura(faixa.previewUrl, HOSTS_APPLE),
    link: urlSegura(faixa.trackViewUrl, HOSTS_APPLE),
  };
}

export async function GET(req: Request) {
  if (!dentroDoLimite(`faixa:${ipDoCliente(req)}`, 120, 60_000)) return muitasRequisicoes();

  const chave = new URL(req.url).searchParams.get("id") ?? "";
  const musica = getMusica(chave);
  if (!musica) return Response.json({ erro: "música não encontrada" }, { status: 404 });
  const guardado = cache.get(chave);
  if (guardado && Date.now() - guardado.quando < VALIDADE) return Response.json(guardado.corpo, { headers: CABECALHOS });

  let corpo: Corpo = VAZIO;
  let falhou = false;
  try {
    corpo = await viaDeezer(musica);
  } catch {
    falhou = true;
  }
  if (!corpo.previa) {
    try {
      const apple = await viaApple(musica);
      if (apple.previa) corpo = { capa: corpo.capa ?? apple.capa, previa: apple.previa, link: corpo.link ?? apple.link };
      falhou = false;
    } catch {
      /* fica com o que o Deezer trouxe */
    }
  }

  // falha momentânea: não guarda, para tentar de novo na próxima
  if (falhou) return Response.json(corpo, { headers: { "Cache-Control": "no-store" } });
  cache.set(chave, { quando: Date.now(), corpo });
  if (cache.size > 3000) cache.delete(cache.keys().next().value!);
  return Response.json(corpo, { headers: CABECALHOS });
}
