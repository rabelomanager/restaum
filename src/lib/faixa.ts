"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Hct, TonalPalette, hexFromArgb, sourceColorFromImage } from "@material/material-color-utilities";
import type { Musica } from "./tipos";

export type Faixa = { capa: string | null; previa: string | null; link: string | null };

// ── Capa + prévia (via /api/faixa → Deezer) ───────────────────────
const cache = new Map<string, Promise<Faixa>>();
const VAZIA: Faixa = { capa: null, previa: null, link: null };

export function carregarFaixa(m: Pick<Musica, "id">): Promise<Faixa> {
  let p = cache.get(m.id);
  if (!p) {
    p = fetch(`/api/faixa?id=${encodeURIComponent(m.id)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Faixa>) : VAZIA))
      .catch(() => VAZIA);
    cache.set(m.id, p);
    // se falhar, permite tentar de novo depois
    p.then((f) => {
      if (!f.capa && !f.previa) setTimeout(() => cache.delete(m.id), 60_000);
    });
  }
  return p;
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
      img.src = url.replace(/\/\d+x\d+-/, "/120x120-"); // imagem pequena basta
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
};

let estado: EstadoPlayer = { musica: null, faixa: null, tocando: false, progresso: 0, duracao: 30, cor: null };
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
}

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

function tocadorPara(m: Musica, previa: string): HTMLAudioElement {
  const pronto = prontos.get(m.id);
  if (pronto) {
    prontos.delete(m.id);
    return pronto;
  }
  return novoTocador(previa);
}

/** Troca para outra música. Com `cruzar`, faz a transição sem silêncio. */
async function trocarPara(musica: Musica, faixa: Faixa, cruzar: boolean): Promise<boolean> {
  if (!faixa.previa) return false;
  const velho = audio;
  const novo = tocadorPara(musica, faixa.previa);
  audio = novo;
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

export function buscarPrevia(fracao: number) {
  if (audio?.duration) audio.currentTime = Math.max(0, Math.min(1, fracao)) * audio.duration;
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

const SERVIDOR: EstadoPlayer = { musica: null, faixa: null, tocando: false, progresso: 0, duracao: 30, cor: null };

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

/** Versão menor da capa do Deezer (o endereço aceita o tamanho no caminho). */
export function capaNoTamanho(url: string, px: number): string {
  return url.replace(/\/\d+x\d+-/, `/${px}x${px}-`);
}
