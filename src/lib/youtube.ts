import "server-only";
import { rpc } from "./rpc";
import { dentroDoLimite } from "./servidor";
import type { Musica } from "./tipos";

// Vídeos do YouTube das músicas, com cache permanente no Supabase.
// Cada busca na API custa 100 unidades da cota diária (10.000 grátis); por isso
// cada música é buscada no máximo uma vez e o resultado fica guardado.

const CHAVE_SECRETA = process.env.SUPABASE_SECRET_KEY; // só no servidor (Vercel), nunca NEXT_PUBLIC

export const youtubeConfigurado = () => Boolean(process.env.YOUTUBE_API_KEY);

/** IDs já guardados no banco (null = buscado e não encontrado). */
export async function videosGuardados(ids: string[]): Promise<Map<string, string | null>> {
  const mapa = new Map<string, string | null>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await rpc<{ musica_id: string; video_id: string | null }[]>("videos_youtube", {
      p_ids: ids.slice(i, i + 100),
    });
    if (error || !data) {
      if (error) console.warn("[videos_youtube]", error.message);
      break;
    }
    for (const r of data) mapa.set(r.musica_id, r.video_id);
  }
  return mapa;
}

async function guardar(musicaId: string, videoId: string | null) {
  if (!CHAVE_SECRETA) return;
  const { error } = await rpc("salvar_video_youtube", { p_musica_id: musicaId, p_video_id: videoId }, CHAVE_SECRETA);
  if (error) console.warn("[salvar_video_youtube]", error.message);
}

type Busca = { ok: true; id: string | null } | { ok: false; cotaEsgotada: boolean };

async function buscarNaApi(m: Pick<Musica, "titulo" | "artista">, origem: "site" | "cron"): Promise<Busca> {
  const chave = process.env.YOUTUBE_API_KEY;
  if (!chave) return { ok: false, cotaEsgotada: false };
  // teto por hora para buscas vindas do site (a tarefa diária tem a própria cota)
  if (origem === "site" && !dentroDoLimite("yt-global", 60, 60 * 60_000)) return { ok: false, cotaEsgotada: true };
  const q = `${m.artista} ${m.titulo}`.trim();
  const url =
    "https://www.googleapis.com/youtube/v3/search?part=id&type=video&maxResults=1&videoCategoryId=10" +
    `&q=${encodeURIComponent(q)}&key=${encodeURIComponent(chave)}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { ok: false, cotaEsgotada: r.status === 403 || r.status === 429 };
    const j = (await r.json()) as { items?: { id: { videoId: string } }[] };
    const id = j.items?.[0]?.id.videoId ?? null;
    return { ok: true, id: id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null };
  } catch {
    return { ok: false, cotaEsgotada: false };
  }
}

/**
 * Devolve o vídeo de cada música: primeiro do banco, depois da API (no máximo
 * `maxBuscas` buscas novas), guardando o que encontrar.
 */
export async function resolverVideos(
  musicas: Musica[],
  maxBuscas: number,
  origem: "site" | "cron" = "site",
): Promise<{ videos: Map<string, string | null>; buscadas: number; cotaEsgotada: boolean }> {
  const videos = await videosGuardados(musicas.map((m) => m.id));
  const faltando = musicas.filter((m) => !videos.has(m.id)).slice(0, maxBuscas);
  let buscadas = 0;
  let cotaEsgotada = false;
  // 4 buscas por vez
  for (let i = 0; i < faltando.length && !cotaEsgotada; i += 4) {
    const lote = faltando.slice(i, i + 4);
    const resultados = await Promise.all(lote.map((m) => buscarNaApi(m, origem)));
    for (let j = 0; j < lote.length; j++) {
      const r = resultados[j];
      if (r.ok) {
        buscadas++;
        videos.set(lote[j].id, r.id);
        await guardar(lote[j].id, r.id);
      } else if (r.cotaEsgotada) cotaEsgotada = true;
    }
  }
  return { videos, buscadas, cotaEsgotada };
}

/** Músicas do catálogo do banco que ainda não têm vídeo guardado. */
export async function musicasSemVideo(limite: number): Promise<string[]> {
  if (!CHAVE_SECRETA) return [];
  const { data, error } = await rpc<{ musica_id: string }[]>("musicas_sem_video", { p_limite: limite }, CHAVE_SECRETA);
  if (error || !data) {
    if (error) console.warn("[musicas_sem_video]", error.message);
    return [];
  }
  return data.map((r) => r.musica_id);
}
