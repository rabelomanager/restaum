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

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Busca a música na Apple. `estrito`: só aceita o mesmo artista e título parecido
 * (para guardar); sem ele, aceita o melhor palpite (para tocar na hora).
 */
export async function buscarNaApple(m: Pick<Musica, "titulo" | "artista" | "origem">, estrito: boolean): Promise<Corpo> {
  const a = artistaPrincipal(m.artista);
  const t = limpar(m.titulo);
  const pais = m.origem === "brasil" ? "BR" : "US";
  const url =
    `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${pais}` +
    `&term=${encodeURIComponent(`${a} ${t}`)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (r.status === 403 || r.status === 429) throw new FalhaBusca(`Apple HTTP ${r.status}`);
  if (!r.ok) return VAZIO;
  const j = (await r.json()) as { results?: AppleTrack[] };
  const lista = (j.results ?? []).filter((x) => x.previewUrl);
  const na = normal(a);
  const nt = normal(t);
  const doArtista = lista.filter((x) => normal(x.artistName).includes(na) || na.includes(normal(x.artistName)));
  const mesmoTitulo = (x: AppleTrack) => {
    const n = normal(limpar(x.trackName));
    return n === nt || n.startsWith(nt) || nt.startsWith(n);
  };
  const faixa = doArtista.find(mesmoTitulo) ?? (estrito ? undefined : (doArtista[0] ?? lista[0]));
  if (!faixa) return VAZIO;
  return {
    capa: urlSegura(faixa.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x600bb."), HOSTS_APPLE),
    previa: urlSegura(faixa.previewUrl, HOSTS_APPLE),
    link: urlSegura(faixa.trackViewUrl, HOSTS_APPLE),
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
