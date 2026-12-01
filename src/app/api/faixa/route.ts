// Capa e prévia de 30 s de uma música.
// 1. prévia guardada no Supabase (link da Apple, não expira, sem busca nenhuma na hora);
// 2. se não houver, ou se o navegador avisar que ela falhou (?fresca=1): Deezer, com a Apple de reserva.
// GET /api/faixa?id=<id da música no catálogo>
// Só aceita músicas do catálogo: o servidor monta a busca, então a rota não vira um proxy aberto.
import { getMusica } from "@/lib/catalogo";
import {
  artistaPrincipal,
  buscarNaApple,
  FalhaBusca,
  limpar,
  previasGuardadas,
  VAZIO,
  type Corpo,
} from "@/lib/previas";
import { dentroDoLimite, ipDoCliente, muitasRequisicoes, urlSegura } from "@/lib/servidor";
import type { Musica } from "@/lib/tipos";

type DeezerTrack = {
  title: string;
  preview: string;
  link: string;
  artist: { name: string };
  album: { cover_medium: string; cover_big: string };
};

const HOSTS_DEEZER = /(^|\.)(dzcdn\.net|deezer\.com)$/;

// Prévia guardada: o link não expira; 30 min de CDN para uma troca da tarefa diária chegar logo.
const CABECALHOS_GUARDADA = { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=300" };

// Busca ao vivo: o link do Deezer é assinado e vale cerca de 1 h. Somando este cache (20 min),
// o da CDN (10 min + 5) e o do navegador (20 min), o link entregue nunca chega a vencer.
const cache = new Map<string, { quando: number; corpo: Corpo }>();
const VALIDADE = 20 * 60 * 1000;
const CABECALHOS_AO_VIVO = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" };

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

export async function GET(req: Request) {
  if (!dentroDoLimite(`faixa:${ipDoCliente(req)}`, 120, 60_000)) return muitasRequisicoes();

  const params = new URL(req.url).searchParams;
  const chave = params.get("id") ?? "";
  const fresca = params.get("fresca") === "1"; // a guardada falhou no navegador
  const musica = getMusica(chave);
  if (!musica) return Response.json({ erro: "música não encontrada" }, { status: 404 });

  if (!fresca) {
    const guardada = (await previasGuardadas()).get(chave);
    if (guardada?.previa) return Response.json(guardada, { headers: CABECALHOS_GUARDADA });
  }

  const emCache = cache.get(chave);
  if (emCache && Date.now() - emCache.quando < VALIDADE)
    return Response.json(emCache.corpo, { headers: CABECALHOS_AO_VIVO });

  let corpo: Corpo = VAZIO;
  let falhou = false;
  try {
    corpo = await viaDeezer(musica);
  } catch {
    falhou = true;
  }
  if (!corpo.previa) {
    try {
      const apple = await comRetentativa(() => buscarNaApple(musica, false));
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
  return Response.json(corpo, { headers: CABECALHOS_AO_VIVO });
}
