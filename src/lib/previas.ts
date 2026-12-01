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

export async function previasGuardadas(): Promise<Map<string, Corpo>> {
  if (guardadas && Date.now() - guardadas.quando < VALIDADE) return guardadas.mapa;
  carregando ??= rpc<{ musica_id: string; previa: string; capa: string | null; link: string | null }[]>(
    "previas_guardadas",
    {},
  )
    .then(({ data, error }) => {
      if (error || !data) {
        if (error) console.warn("[previas_guardadas]", error.message);
        return guardadas?.mapa ?? new Map<string, Corpo>(); // falhou: fica com o que tinha
      }
      const mapa = new Map(data.map((r) => [r.musica_id, { previa: r.previa, capa: r.capa, link: r.link }]));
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
  // remove "(Remix)", "feat. X" etc. para melhorar a busca
  return s
    .replace(/\(.*?\)/g, " ")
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
const VERSOES =
  /\b(remix|mix|live|ao vivo|ac[uú]stic[oa]|acoustic|version|vers[aã]o|edit|instrumental|karaok[eê]|cover|demo|remaster(ed)?|radio|extended|reprise|sped up|slowed|playback)\b/gi;

/**
 * Nota de 0 a 100 de quanto o título encontrado é a música do catálogo.
 * Evita pegar a "parte 2" (ex.: "Tô Feliz (Matei o Presidente) 2"), remix, ao vivo etc.
 * 40 ou mais = aceitável.
 */
export function notaDoTitulo(original: string, encontrado: string): number {
  const o = normal(original);
  const c = normal(encontrado);
  const oL = normal(limpar(original));
  const cL = normal(limpar(encontrado));
  let nota: number;
  if (c === o) nota = 100;
  else if (cL === oL || c === oL || cL === o) nota = 85;
  else if (c.startsWith(o) || o.startsWith(c) || cL.startsWith(oL) || oL.startsWith(cL)) nota = 50;
  else return 0;
  const minusculo = original.toLowerCase();
  const versoes = (encontrado.match(VERSOES) ?? []).filter((v) => !minusculo.includes(v.toLowerCase()));
  nota -= 35 * versoes.length;
  // número que a original não tem: "2", "Pt. 2", "Vol. 3"
  const numerosO: string[] = original.match(/\d+/g) ?? [];
  if ((encontrado.match(/\d+/g) ?? []).some((n) => !numerosO.includes(n))) nota -= 60;
  return Math.max(0, nota);
}

/** O artista encontrado é o do catálogo? (compara o artista principal) */
export function mesmoArtista(original: string, encontrado: string): boolean {
  original = ajustarArtista(original);
  encontrado = ajustarArtista(encontrado);
  // nome inteiro (sem participações): "Jorge & Mateus" = "Jorge & Mateus", "Future feat. Drake" = "Future"
  const o = normal(limpar(original));
  const e = normal(limpar(encontrado));
  if (!o || !e) return false;
  if (o === e || e.includes(o)) return true;
  // senão, todos os nomes do crédito menor têm que estar no outro:
  // "Lady Gaga & Bruno Mars" x "Bruno Mars" bate; "Jorge & Mateus" x "Jorge Veiga" não;
  // "Henrique & Juliano" x "Henrique e Diego" não.
  const po = partesDoArtista(original);
  const pe = partesDoArtista(encontrado);
  const comuns = po.filter((p) => p.length >= 4 && pe.includes(p)).length;
  return comuns > 0 && comuns >= Math.min(po.length, pe.length);
}

/** "The Black Eyed Peas" = "Black Eyed Peas"; "P!nk" = "Pink". */
function ajustarArtista(a: string): string {
  return a.replace(/!/g, "i").replace(/(^|[,&]\s*)the\s+/gi, "$1");
}

/** Nomes de um crédito: "Zé Neto & Cristiano, Anitta" -> ["zeneto", "cristiano", "anitta"]. */
function partesDoArtista(a: string): string[] {
  return limpar(a)
    .split(/\s*(?:&|,|\/|\+| e | x | com | and | y )\s*/i)
    .map(normal)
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
    `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${pais}` +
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
