// Capa e prévia de 30 s de uma música.
// 1. prévia guardada no Supabase (link da Apple, não expira, sem busca nenhuma na hora);
// 2. se não houver, ou se o navegador avisar que ela falhou (?fresca=1): Deezer, com a Apple de reserva.
// GET /api/faixa?id=<id da música no catálogo>
// Só aceita músicas do catálogo: o servidor monta a busca, então a rota não vira um proxy aberto.
import { getMusica } from "@/lib/catalogo";
import {
  artistaParaBusca,
  artistaPrincipal,
  buscarNaApple,
  FalhaBusca,
  limpar,
  mesmoArtista,
  notaDoTitulo,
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

/** Prévia inteira? O Deezer às vezes entrega um arquivo de ~1 s (15 KB) em vez de 30 s (~480 KB). */
async function previaInteira(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(3000) });
    const tamanho = Number(r.headers.get("content-length") ?? 0);
    return !r.ok || !tamanho || tamanho > 150_000; // na dúvida, aceita
  } catch {
    return true;
  }
}

async function buscarDeezer(q: string): Promise<DeezerTrack[]> {
  const r = await fetch(`https://api.deezer.com/search?limit=10&q=${encodeURIComponent(q)}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new FalhaBusca(`Deezer HTTP ${r.status}`);
  const j = (await r.json()) as { data?: DeezerTrack[]; error?: unknown };
  // O Deezer avisa excesso de chamadas com status 200 e { error } no corpo.
  if (j.error) throw new FalhaBusca("erro do Deezer");
  return (j.data ?? []).filter((x) => x.preview);
}

const corpoDeezer = (faixa: DeezerTrack): Corpo => ({
  capa: urlSegura(faixa.album.cover_big || faixa.album.cover_medium, HOSTS_DEEZER),
  previa: urlSegura(faixa.preview, HOSTS_DEEZER),
  link: urlSegura(faixa.link, HOSTS_DEEZER),
});

/**
 * Procura no Deezer a gravação certa: mesmo artista, título com nota boa (sem "parte 2",
 * remix, ao vivo...) e prévia inteira. Devolve também um palpite (o 1º do artista) para
 * usar só se nenhuma fonte achar a certa.
 */
async function viaDeezer(m: Musica): Promise<{ achada: Corpo; palpite: DeezerTrack | null }> {
  // crédito inteiro primeiro ("Jorge & Mateus"), depois só o principal (colaborações)
  const a = artistaParaBusca(m.artista);
  const p = artistaPrincipal(m.artista);
  const completo = m.titulo.replace(/["\\]/g, " ");
  const curto = limpar(m.titulo);
  const consultas = [
    `artist:"${a}" track:"${completo}"`,
    `artist:"${a}" track:"${curto}"`,
    `artist:"${p}" track:"${curto}"`,
    `${curto} ${a}`,
  ];
  let palpite: DeezerTrack | null = null;
  for (const q of [...new Set(consultas)]) {
    const doArtista = (await comRetentativa(() => buscarDeezer(q))).filter((x) => mesmoArtista(m.artista, x.artist.name));
    palpite ??= doArtista[0] ?? null;
    const boas = doArtista
      .map((x) => ({ x, nota: notaDoTitulo(m.titulo, x.title) }))
      .filter((p) => p.nota >= 40)
      .sort((p, q2) => q2.nota - p.nota);
    for (const { x } of boas) if (await previaInteira(x.preview)) return { achada: corpoDeezer(x), palpite };
  }
  return { achada: VAZIO, palpite };
}

export async function GET(req: Request) {
  if (!dentroDoLimite(`faixa:${ipDoCliente(req)}`, 120, 60_000)) return muitasRequisicoes();

  const params = new URL(req.url).searchParams;
  const chave = params.get("id") ?? "";
  const fresca = params.get("fresca") === "1"; // a guardada falhou no navegador
  const soApple = params.get("fonte") === "apple"; // a do Deezer veio quebrada no navegador
  const musica = getMusica(chave);
  if (!musica) return Response.json({ erro: "música não encontrada" }, { status: 404 });

  if (!fresca) {
    const guardada = (await previasGuardadas()).get(chave);
    if (guardada?.previa) return Response.json(guardada, { headers: CABECALHOS_GUARDADA });
  }

  if (soApple) {
    try {
      const apple = await comRetentativa(() => buscarNaApple(musica, false));
      return Response.json(apple, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return Response.json(VAZIO, { headers: { "Cache-Control": "no-store" } });
    }
  }

  const emCache = cache.get(chave);
  if (emCache && Date.now() - emCache.quando < VALIDADE)
    return Response.json(emCache.corpo, { headers: CABECALHOS_AO_VIVO });

  // 1. Deezer, gravação certa; 2. Apple, gravação certa; 3. palpite do Deezer; 4. palpite da Apple
  let corpo: Corpo = VAZIO;
  let palpite: DeezerTrack | null = null;
  let falhou = false;
  try {
    ({ achada: corpo, palpite } = await viaDeezer(musica));
  } catch {
    falhou = true;
  }
  if (!corpo.previa) {
    try {
      const certa = await comRetentativa(() => buscarNaApple(musica, true));
      if (certa.previa) corpo = certa;
      else if (palpite && (await previaInteira(palpite.preview))) corpo = corpoDeezer(palpite);
      else corpo = await comRetentativa(() => buscarNaApple(musica, false));
      falhou = false;
    } catch {
      if (palpite) corpo = corpoDeezer(palpite);
    }
  }

  // falha momentânea: não guarda, para tentar de novo na próxima
  if (falhou) return Response.json(corpo, { headers: { "Cache-Control": "no-store" } });
  cache.set(chave, { quando: Date.now(), corpo });
  if (cache.size > 3000) cache.delete(cache.keys().next().value!);
  return Response.json(corpo, { headers: CABECALHOS_AO_VIVO });
}
