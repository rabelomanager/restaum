import "server-only";
import { rpc } from "./rpc";
import { urlSegura } from "./servidor";
import type { Musica } from "./tipos";

// Prévias guardadas no Supabase (links da Apple, que não expiram) e a busca na Apple (iTunes).
// Com as prévias guardadas, o jogo não faz busca nenhuma na hora de tocar, não importa
// quantas pessoas estejam jogando.

export type Corpo = { capa: string | null; previa: string | null; link: string | null };
export const VAZIO: Corpo = { capa: null, previa: null, link: null };
export const HOSTS_APPLE = /(^|\.)(mzstatic\.com|audio-ssl\.itunes\.apple\.com|music\.apple\.com)$/;

const CHAVE_SECRETA = process.env.SUPABASE_SECRET_KEY; // só no servidor (Vercel)

// ── Leitura (cache em memória de 30 min por instância) ────────────
let guardadas: { quando: number; mapa: Map<string, Corpo> } | null = null;
let carregando: Promise<Map<string, Corpo>> | null = null;
const VALIDADE = 30 * 60_000;

type Linha = { musica_id: string; previa: string; capa: string | null; link: string | null };

/** Lê todas, de 1.000 em 1.000 (o máximo que o Supabase entrega por vez). */
async function carregarTodas(): Promise<Map<string, Corpo> | null> {
  const mapa = new Map<string, Corpo>();
  for (let inicio = 0; inicio < 20_000; inicio += 1000) {
    const { data, error } = await rpc<Linha[]>("previas_guardadas", {}, undefined, {
      order: "musica_id",
      offset: String(inicio),
      limit: "1000",
    });
    if (error || !data) {
      if (error) console.warn("[previas_guardadas]", error.message);
      return null;
    }
    for (const r of data) mapa.set(r.musica_id, { previa: r.previa, capa: r.capa, link: r.link });
    if (data.length < 1000) break;
  }
  return mapa;
}

// ── Uma prévia só (o que a rota /api/faixa usa) ───────────────────
// Busca só a linha da música pedida (~0,4 KB) e guarda 6 h em memória, para não baixar a
// lista inteira (~480 KB) a cada instância do servidor: isso gastaria a franquia de
// tráfego do Supabase. Uma troca feita pela tarefa das 4h chega em até 6 h; se a guardada
// falhar antes disso, o navegador pede uma fresca (Deezer/Apple) na hora.
const umaPorVez = new Map<string, { quando: number; corpo: Corpo | null }>();
const VALIDADE_UMA = 6 * 60 * 60_000;

export async function previaGuardada(id: string): Promise<Corpo | null> {
  const guardada = umaPorVez.get(id);
  if (guardada && Date.now() - guardada.quando < VALIDADE_UMA) return guardada.corpo;
  const { data, error } = await rpc<Linha[]>("previas_guardadas", {}, undefined, { musica_id: `eq.${id}` });
  if (error || !data) {
    if (error) console.warn("[previas_guardadas]", error.message);
    return guardada?.corpo ?? null; // falhou: fica com o que tinha
  }
  const r = data[0];
  const corpo = r ? { previa: r.previa, capa: r.capa, link: r.link } : null;
  umaPorVez.set(id, { quando: Date.now(), corpo });
  if (umaPorVez.size > 3000) umaPorVez.delete(umaPorVez.keys().next().value!);
  return corpo;
}

/** Todas as prévias (só a tarefa diária usa: lê a lista inteira uma vez por dia). */
export async function previasGuardadas(): Promise<Map<string, Corpo>> {
  if (guardadas && Date.now() - guardadas.quando < VALIDADE) return guardadas.mapa;
  carregando ??= carregarTodas()
    .then((mapa) => {
      if (!mapa) return guardadas?.mapa ?? new Map<string, Corpo>(); // falhou: fica com o que tinha
      guardadas = { quando: Date.now(), mapa };
      return mapa;
    })
    .finally(() => {
      carregando = null;
    });
  return carregando;
}

// ── Escrita (só a tarefa diária, com a chave secreta) ─────────────
export async function salvarPrevia(id: string, c: Corpo) {
  if (!CHAVE_SECRETA || !c.previa) return;
  const { error } = await rpc(
    "salvar_previa",
    { p_musica_id: id, p_previa: c.previa, p_capa: c.capa, p_link: c.link },
    CHAVE_SECRETA,
  );
  if (error) console.warn("[salvar_previa]", error.message);
}

export async function marcarVerificadas(ids: string[]) {
  if (!CHAVE_SECRETA || ids.length === 0) return;
  const { error } = await rpc("marcar_previas_verificadas", { p_ids: ids }, CHAVE_SECRETA);
  if (error) console.warn("[marcar_previas_verificadas]", error.message);
}

export async function removerPrevia(id: string) {
  if (!CHAVE_SECRETA) return;
  const { error } = await rpc("remover_previa", { p_musica_id: id }, CHAVE_SECRETA);
  if (error) console.warn("[remover_previa]", error.message);
}

export async function musicasSemPrevia(limite: number): Promise<string[]> {
  if (!CHAVE_SECRETA) return [];
  const { data, error } = await rpc<{ musica_id: string }[]>("musicas_sem_previa", { p_limite: limite }, CHAVE_SECRETA);
  if (error) console.warn("[musicas_sem_previa]", error.message);
  return (data ?? []).map((r) => r.musica_id);
}

// ── Busca na Apple ────────────────────────────────────────────────
type AppleTrack = { artistName: string; trackName: string; previewUrl?: string; artworkUrl100?: string; trackViewUrl?: string };

export class FalhaBusca extends Error {}

export function limpar(s: string) {
  // remove "(Remix)", "[Radio Edit]", "feat. X" etc. para melhorar a busca
  return s
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(feat\.?|featuring|ft\.?|part\.?|participação)\b.*$/i, " ")
    .replace(/["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function artistaPrincipal(a: string) {
  return limpar(a).split(/\s*(?:&|,| e | x | com )\s*/i)[0];
}

export const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

// Versões diferentes da gravação original (só contam se o título do catálogo não tiver a palavra).
const VERSOES_OUTRAS =
  /\b(remix|mix|live|ao vivo|ac[uú]stic[oa]|acoustic|demo|extended|reprise|sped up|slowed)\b/gi;
// Gravações de outra pessoa (karaokê, cover, "made famous by"): praticamente descartadas.
const REGRAVACOES = /\b(instrumental|karaok[eê]|cover|playback|made famous|originally performed|tribute|in the style of)\b/gi;
// Variações da mesma gravação (radio edit, remaster, versão do single): perdem pouco.
const VERSOES_MESMAS = /\b(remaster(ed)?|radio edit|single version|edit|radio|version|vers[aã]o|mono|stereo)\b/gi;
const ROMANOS: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4", v: "5" };

/** "Part I" = "Pt. 1"; tira "(feat. X)" / "[with X]" do título; tira o artigo do começo. */
function padronizarTitulo(s: string): string {
  return s
    .replace(/[(\[]\s*(feat\.?|featuring|ft\.?|with|com|part\.|participação)[^)\]]*[)\]]/gi, " ")
    .replace(/\b(part|pt)\.?\s+(i{1,3}|iv|v)\b/gi, (_, __, r: string) => `Pt. ${ROMANOS[r.toLowerCase()]}`)
    .replace(/\bpart\b\.?/gi, "Pt.")
    .replace(/^\s*(o|a|os|as|the|el|la)\s+/i, "")
    .trim();
}

/**
 * Nota de 0 a 100 de quanto o título encontrado é a música do catálogo.
 * Evita pegar a "parte 2" (ex.: "Tô Feliz (Matei o Presidente) 2"), remix, ao vivo, cover etc.
 * 40 ou mais = aceitável.
 */
export function notaDoTitulo(original: string, encontrado: string): number {
  const po = padronizarTitulo(original);
  const pe = padronizarTitulo(encontrado);
  const o = normal(po);
  const c = normal(pe);
  const oL = normal(limpar(po));
  const cL = normal(limpar(pe));
  if (!o || !c) return 0;
  let nota: number;
  if (c === o) nota = 100;
  else if (cL === oL || c === oL || cL === o) nota = 85;
  else if (c.startsWith(o) || o.startsWith(c) || (oL && cL && (cL.startsWith(oL) || oL.startsWith(cL)))) nota = 50;
  else return 0;
  const minusculo = original.toLowerCase();
  const novas = (re: RegExp) => (pe.match(re) ?? []).filter((v) => !minusculo.includes(v.toLowerCase())).length;
  nota -= 35 * novas(VERSOES_OUTRAS);
  nota -= 60 * novas(REGRAVACOES);
  nota -= 5 * novas(VERSOES_MESMAS);
  // número que a original não tem ("2", "Pt. 2", "Vol. 3"); anos de remaster não contam
  const numerosO: string[] = po.match(/\d+/g) ?? [];
  const numerosE: string[] = pe.replace(/\b(19|20)\d\d\b(?=[^)\]]*remaster)/gi, " ").match(/\d+/g) ?? [];
  if (numerosE.some((n) => !numerosO.includes(n))) nota -= 60;
  return Math.max(0, nota);
}

// Artistas que mudaram de nome ou aparecem com outro nome nos serviços.
const APELIDOS: Record<string, string> = {
  jojotodynho: "jojomaronttinni",
  ladyantebellum: "ladya",
  tomjobim: "antoniocarlosjobim",
  puffdaddy: "diddy",
  pdiddy: "diddy",
  princeandtherevolution: "prince",
  therevolution: "prince",
  wham: "georgemichael",
};
const apelido = (p: string) => APELIDOS[p] ?? p;

/** O artista encontrado é o do catálogo? */
export function mesmoArtista(original: string, encontrado: string): boolean {
  original = ajustarArtista(original);
  encontrado = ajustarArtista(encontrado);
  // nome inteiro (sem participações): "Jorge & Mateus" = "Jorge & Mateus", "Future feat. Drake" = "Future"
  const o = apelido(normal(limpar(original)));
  const e = apelido(normal(limpar(encontrado)));
  if (!o || !e) return false;
  if (o === e || e.includes(o)) return true;
  // senão, todos os nomes do crédito menor têm que estar no outro:
  // "Lady Gaga & Bruno Mars" x "Bruno Mars" bate; "Jorge & Mateus" x "Jorge Veiga" não;
  // "Henrique & Juliano" x "Henrique e Diego" não. As participações do catálogo também
  // valem ("Wham! feat. George Michael" x "George Michael").
  const po = partesDoArtista(original, true);
  const pe = partesDoArtista(encontrado, false);
  const comuns = pe.filter((p) => p.length >= 4 && po.includes(p)).length;
  return comuns > 0 && comuns >= Math.min(partesDoArtista(original, false).length, pe.length);
}

/** "The Black Eyed Peas" = "Black Eyed Peas"; "P!nk" = "Pink". */
function ajustarArtista(a: string): string {
  return a.replace(/!/g, "i").replace(/(^|[,&]\s*)the\s+/gi, "$1");
}

/**
 * Nomes de um crédito: "Zé Neto & Cristiano, Anitta" -> ["zeneto", "cristiano", "anitta"].
 * `comParticipacoes`: inclui quem vem depois de "feat." ("Future feat. Drake" -> future, drake).
 */
function partesDoArtista(a: string, comParticipacoes: boolean): string[] {
  const base = comParticipacoes ? a.replace(/\b(feat\.?|featuring|ft\.?|part\.?|participação)\b/gi, ",") : limpar(a);
  return base
    .replace(/[()]/g, " ")
    .split(/\s*(?:&|,|\/|\+| e | x | com | and | y )\s*/i)
    .map((p) => apelido(normal(p)))
    .filter(Boolean);
}

/** Nome do artista para buscar: o crédito inteiro, sem participações ("Jorge & Mateus"). */
export function artistaParaBusca(a: string): string {
  return limpar(a).replace(/["\\]/g, " ").trim();
}

/**
 * Busca a música na Apple. `estrito`: só aceita o mesmo artista e título parecido
 * (para guardar); sem ele, aceita o melhor palpite (para tocar na hora).
 */
export async function buscarNaApple(m: Pick<Musica, "titulo" | "artista" | "origem">, estrito: boolean): Promise<Corpo> {
  return (await procurarNaApple(m, estrito)).corpo;
}

/** Igual a buscarNaApple, mas diz também o nome da faixa escolhida (para conferência). */
export async function procurarNaApple(
  m: Pick<Musica, "titulo" | "artista" | "origem">,
  estrito: boolean,
  pais: "BR" | "US" = m.origem === "brasil" ? "BR" : "US",
): Promise<{ corpo: Corpo; nome: string | null }> {
  const a = artistaParaBusca(m.artista);
  const t = limpar(m.titulo);
  const url =
    `https://itunes.apple.com/search?media=music&entity=song&limit=25&country=${pais}` +
    `&term=${encodeURIComponent(`${a} ${t}`)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (r.status === 403 || r.status === 429) throw new FalhaBusca(`Apple HTTP ${r.status}`);
  if (!r.ok) return { corpo: VAZIO, nome: null };
  const j = (await r.json()) as { results?: AppleTrack[] };
  const lista = (j.results ?? []).filter((x) => x.previewUrl);
  const doArtista = lista.filter((x) => mesmoArtista(m.artista, x.artistName));
  // a de melhor nota de título; sem nenhuma boa, só no modo solto fica com um palpite
  const melhor = doArtista
    .map((x) => ({ x, nota: notaDoTitulo(m.titulo, x.trackName) }))
    .sort((p, q) => q.nota - p.nota)[0];
  const faixa = melhor && melhor.nota >= 40 ? melhor.x : estrito ? undefined : (doArtista[0] ?? lista[0]);
  if (!faixa) return { corpo: VAZIO, nome: null };
  return {
    corpo: {
      capa: urlSegura(faixa.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x600bb."), HOSTS_APPLE),
      previa: urlSegura(faixa.previewUrl, HOSTS_APPLE),
      link: urlSegura(faixa.trackViewUrl, HOSTS_APPLE),
    },
    nome: `${faixa.trackName} - ${faixa.artistName}`,
  };
}

/**
 * Confere se o link da prévia ainda responde (pede só o primeiro byte).
 * "incerto" = falha de rede ou erro do servidor: não dá para dizer que quebrou.
 */
export async function estadoDaPrevia(url: string): Promise<"ok" | "quebrado" | "incerto"> {
  try {
    const r = await fetch(url, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(8000) });
    await r.body?.cancel();
    if (r.ok) return "ok";
    return r.status >= 400 && r.status < 500 ? "quebrado" : "incerto";
  } catch {
    return "incerto";
  }
}
