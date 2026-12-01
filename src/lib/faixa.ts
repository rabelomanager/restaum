"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Hct, TonalPalette, hexFromArgb, sourceColorFromImage } from "@material/material-color-utilities";
import type { Musica } from "./tipos";

export type Faixa = { capa: string | null; previa: string | null; link: string | null };

// ── Capa + prévia (via /api/faixa: prévia guardada, ou Deezer com a Apple de reserva) ──
// O link da prévia do Deezer é assinado e expira em cerca de 1 h, por isso o cache dura 20 min.
const cache = new Map<string, { quando: number; p: Promise<Faixa> }>();
const VAZIA: Faixa = { capa: null, previa: null, link: null };
const VALIDADE_MS = 20 * 60_000;

// Músicas que, na última tentativa, vieram sem prévia nenhuma.
const semPrevia = new Set<string>();

/**
 * `nova`: ignora o cache e pede ao servidor um link buscado na hora (o anterior falhou).
 * `soApple`: pula o Deezer (a prévia dele veio quebrada, curta demais).
 */
export function carregarFaixa(m: Pick<Musica, "id">, nova = false, soApple = false): Promise<Faixa> {
  const guardada = cache.get(m.id);
  if (guardada && !nova && Date.now() - guardada.quando < VALIDADE_MS) return guardada.p;
  const extra = nova ? `&fresca=1${soApple ? "&fonte=apple" : ""}&t=${Date.now()}` : "";
  const p = fetch(`/api/faixa?id=${encodeURIComponent(m.id)}${extra}`, nova ? { cache: "no-store" } : undefined)
    .then((r) => (r.ok ? (r.json() as Promise<Faixa>) : VAZIA))
    .catch(() => VAZIA);
  cache.set(m.id, { quando: Date.now(), p });
  p.then((f) => {
    if (f.previa) semPrevia.delete(m.id);
    else {
      semPrevia.add(m.id);
      // na próxima vez tenta de novo (pode ter sido limite momentâneo do Deezer)
      if (cache.get(m.id)?.p === p) cache.delete(m.id);
    }
  });
  return p;
}

/** Falso se a última busca desta música voltou sem prévia nenhuma. */
export function temPrevia(id: string): boolean {
  return !semPrevia.has(id);
}

export function useFaixa(m: Musica | undefined): Faixa | null {
  const [faixa, setFaixa] = useState<{ id: string; f: Faixa } | null>(null);
  useEffect(() => {
    if (!m) return;
    let vivo = true;
    carregarFaixa(m).then((f) => vivo && setFaixa({ id: m.id, f }));
    return () => {
      vivo = false;
    };
  }, [m]);
  return m && faixa?.id === m.id ? faixa.f : null;
}

// ── Cor dinâmica (Material Design 3) ──────────────────────────────
// Extrai a cor dominante da capa e gera tons escuros, com croma limitado,
// para tingir de leve o fundo do player sem competir com a capa.
export type CorPlayer = { fundo: string; borda: string };
const cacheCor = new Map<string, Promise<CorPlayer | null>>();

function corDaCapa(url: string): Promise<CorPlayer | null> {
  let p = cacheCor.get(url);
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, erro) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => ok(img);
      img.onerror = erro;
      img.src = capaNoTamanho(url, 120); // imagem pequena basta
    })
      .then(sourceColorFromImage)
      .then((argb) => {
        const hct = Hct.fromInt(argb);
        const paleta = TonalPalette.fromHueAndChroma(hct.hue, Math.min(hct.chroma, 30));
        return { fundo: hexFromArgb(paleta.tone(16)), borda: hexFromArgb(paleta.tone(28)) };
      })
      .catch(() => null);
    cacheCor.set(url, p);
  }
  return p;
}

// ── Player global (uma prévia por vez) ────────────────────────────
// Para a revelação tocar uma música atrás da outra sem silêncio:
// - cada próxima música ganha o próprio tocador, já carregado (preCarregar);
// - na troca, a atual abaixa e a nova sobe ao mesmo tempo (transição cruzada).
export type EstadoPlayer = {
  musica: Musica | null;
  faixa: Faixa | null;
  tocando: boolean;
  progresso: number; // 0..1
  duracao: number; // segundos
  cor: CorPlayer | null;
  temProxima: boolean; // a tela atual sabe qual é a próxima prévia (botão "próxima" no player)
};

let estado: EstadoPlayer = { musica: null, faixa: null, tocando: false, progresso: 0, duracao: 30, cor: null, temProxima: false };
const ouvintes = new Set<() => void>();
const VOLUME = 0.8;
const TRANSICAO_MS = 600;
let audio: HTMLAudioElement | null = null; // o tocador da música atual
const prontos = new Map<string, HTMLAudioElement>(); // música -> tocador já carregado
const ligados = new WeakSet<HTMLAudioElement>();
const fades = new WeakMap<HTMLAudioElement, number>();

function definir(parcial: Partial<EstadoPlayer>) {
  estado = { ...estado, ...parcial };
  for (const o of ouvintes) o();
}

/** Os eventos só atualizam a tela se vierem do tocador atual. */
function ligar(a: HTMLAudioElement) {
  if (ligados.has(a)) return;
  ligados.add(a);
  a.addEventListener("timeupdate", () => {
    if (a !== audio) return;
    definir({ progresso: a.duration ? a.currentTime / a.duration : 0, duracao: a.duration || 30 });
  });
  a.addEventListener("ended", () => a === audio && definir({ tocando: false, progresso: 1 }));
  a.addEventListener("pause", () => a === audio && definir({ tocando: false }));
  a.addEventListener("play", () => a === audio && definir({ tocando: true }));
  // link expirado ou falha de rede: busca um link novo e tenta mais uma vez
  a.addEventListener("error", () => {
    const m = estado.musica;
    if (a !== audio || !m || !a.getAttribute("src") || retentadas.has(m.id)) return;
    retentadas.add(m.id);
    carregarFaixa(m, true).then((f) => {
      if (f.previa && estado.musica?.id === m.id) void trocarPara(m, f, false, true);
    });
  });
  // Prévia quebrada (o Deezer às vezes entrega um arquivo de ~1 s em vez de 30 s):
  // troca pela da Apple e continua tocando.
  a.addEventListener("loadedmetadata", () => verificarCurta(a));
}

function verificarCurta(a: HTMLAudioElement) {
  const m = estado.musica;
  if (a !== audio || !m || !Number.isFinite(a.duration) || a.duration >= 15 || curtas.has(m.id)) return;
  curtas.add(m.id);
  carregarFaixa(m, true, true).then((f) => {
    if (f.previa && f.previa !== a.src && estado.musica?.id === m.id) void trocarPara(m, f, false, true);
  });
}
const retentadas = new Set<string>();
const curtas = new Set<string>();

function novoTocador(src: string): HTMLAudioElement {
  const a = new Audio();
  a.preload = "auto";
  a.src = src;
  a.volume = VOLUME;
  ligar(a);
  a.load();
  return a;
}

function liberar(a: HTMLAudioElement) {
  a.pause();
  a.removeAttribute("src");
  a.load();
}

/** Muda o volume aos poucos; `fim` roda quando termina. */
function fade(a: HTMLAudioElement, para: number, ms: number, fim?: () => void) {
  const anterior = fades.get(a);
  if (anterior) clearInterval(anterior);
  const de = a.volume;
  const inicio = performance.now();
  const id = window.setInterval(() => {
    const t = Math.min(1, (performance.now() - inicio) / ms);
    a.volume = Math.max(0, Math.min(1, de + (para - de) * t));
    if (t >= 1) {
      clearInterval(id);
      fades.delete(a);
      fim?.();
    }
  }, 30);
  fades.set(a, id);
}

function tocadorPara(m: Musica, previa: string, novo = false): HTMLAudioElement {
  const pronto = prontos.get(m.id);
  if (pronto && (novo || pronto.error)) {
    prontos.delete(m.id);
    liberar(pronto);
  } else if (pronto) {
    prontos.delete(m.id);
    return pronto;
  }
  return novoTocador(previa);
}

/** Troca para outra música. Com `cruzar`, faz a transição sem silêncio. */
async function trocarPara(musica: Musica, faixa: Faixa, cruzar: boolean, linkNovo = false): Promise<boolean> {
  if (!faixa.previa) {
    // sem prévia no cache: pede de novo uma vez antes de desistir
    if (linkNovo) return false;
    const f = await carregarFaixa(musica, true);
    return f.previa ? trocarPara(musica, f, cruzar, true) : false;
  }
  if (!linkNovo) retentadas.delete(musica.id);
  const velho = audio;
  const novo = tocadorPara(musica, faixa.previa, linkNovo);
  audio = novo;
  // tocador pré-carregado já tem a duração: confere se a prévia não veio quebrada
  if (novo.readyState >= 1) queueMicrotask(() => verificarCurta(novo));
  definir({ musica, faixa, progresso: 0, tocando: false, cor: null });
  if (faixa.capa)
    corDaCapa(faixa.capa).then((cor) => {
      if (estado.musica?.id === musica.id) definir({ cor });
    });

  novo.currentTime = 0;
  if (velho && velho !== novo && cruzar && !velho.paused) {
    novo.volume = 0;
    fade(velho, 0, TRANSICAO_MS, () => liberar(velho));
  } else {
    if (velho && velho !== novo) liberar(velho);
    novo.volume = VOLUME;
  }
  try {
    await novo.play();
    if (novo.volume < VOLUME) fade(novo, VOLUME, TRANSICAO_MS);
    return true;
  } catch {
    if (audio === novo) definir({ tocando: false });
    return false;
  }
}

/** Toca a prévia da música; se já for a atual, alterna play/pausa. */
export function alternarPrevia(musica: Musica, faixa: Faixa) {
  if (!faixa.previa) return;
  if (estado.musica?.id === musica.id && audio) {
    if (audio.paused) {
      if (audio.ended) audio.currentTime = 0;
      audio.volume = VOLUME;
      audio.play().catch(() => {});
    } else audio.pause();
    return;
  }
  void trocarPara(musica, faixa, false);
}

/**
 * Toca a prévia do começo, com transição cruzada a partir da música atual.
 * Usado na revelação automática. Devolve false se o navegador bloquear o autoplay.
 */
export function tocarPrevia(musica: Musica, faixa: Faixa): Promise<boolean> {
  return trocarPara(musica, faixa, true);
}

export function pausarPrevia() {
  audio?.pause();
}

/**
 * Chama `fim` quando a prévia desta música tiver tocado `segundos` de áudio de verdade
 * (pelo tempo do próprio áudio, então carregamento lento e som bloqueado não contam), ou acabar.
 * Devolve uma função que cancela.
 */
export function quandoTocar(musicaId: string, segundos: number, fim: () => void): () => void {
  let feito = false;
  const id = window.setInterval(() => {
    const a = audio;
    if (feito || !a || estado.musica?.id !== musicaId) return;
    // "ended" só conta se a prévia for inteira (a curta/quebrada é trocada pela da Apple)
    if (a.currentTime >= segundos || (a.ended && a.duration >= 15)) {
      feito = true;
      clearInterval(id);
      fim();
    }
  }, 100);
  return () => {
    feito = true;
    clearInterval(id);
  };
}

/** Abaixa e pausa a prévia, só se ela ainda for a desta música (fim do tempo na revelação). */
export function encerrarPrevia(musicaId: string) {
  const a = audio;
  if (!a || estado.musica?.id !== musicaId || a.paused) return;
  fade(a, 0, 250, () => {
    a.pause();
    a.volume = VOLUME;
  });
}

export function buscarPrevia(fracao: number) {
  if (audio?.duration) audio.currentTime = Math.max(0, Math.min(1, fracao)) * audio.duration;
}

// ── Próxima prévia ────────────────────────────────────────────────
// A tela que está tocando (jogo, mata-mata) diz o que é "próxima"; o player só chama.
let acaoProxima: (() => void) | null = null;

/** A tela registra o que fazer no botão "próxima" (null = sem próxima). Devolve quem desfaz. */
export function definirProxima(acao: (() => void) | null): () => void {
  acaoProxima = acao;
  if (estado.temProxima !== Boolean(acao)) definir({ temProxima: Boolean(acao) });
  return () => {
    if (acaoProxima === acao) {
      acaoProxima = null;
      definir({ temProxima: false });
    }
  };
}

export function irParaProxima() {
  acaoProxima?.();
}

export function fecharPlayer() {
  audio?.pause();
  definir({ musica: null, faixa: null, tocando: false, progresso: 0, cor: null });
}

function assinar(cb: () => void) {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}

const SERVIDOR: EstadoPlayer = { musica: null, faixa: null, tocando: false, progresso: 0, duracao: 30, cor: null, temProxima: false };

export function usePlayer(): EstadoPlayer {
  return useSyncExternalStore(
    assinar,
    () => estado,
    () => SERVIDOR,
  );
}

/** id da música tocando agora (ou null). */
export function useTocando(): string | null {
  const p = usePlayer();
  return p.tocando ? (p.musica?.id ?? null) : null;
}

/** Deixa capa e prévia já carregadas num tocador próprio, prontas para tocar sem espera. */
export function preCarregar(m: Pick<Musica, "id">) {
  if (prontos.has(m.id) || estado.musica?.id === m.id) return;
  carregarFaixa(m).then((f) => {
    if (f.capa) new Image().src = capaNoTamanho(f.capa, 250);
    if (!f.previa || prontos.has(m.id) || estado.musica?.id === m.id) return;
    prontos.set(m.id, novoTocador(f.previa));
    // no máximo 6 prontos na memória
    while (prontos.size > 6) {
      const [id, a] = prontos.entries().next().value!;
      prontos.delete(id);
      liberar(a);
    }
  });
}

/** Capa no tamanho pedido (Deezer e Apple aceitam o tamanho no caminho). */
export function capaNoTamanho(url: string, px: number): string {
  // Deezer: .../250x250-000000-80-0-0.jpg · Apple: .../600x600bb.jpg
  return url.replace(/\/\d+x\d+-/, `/${px}x${px}-`).replace(/\/\d+x\d+bb\./, `/${px}x${px}bb.`);
}
