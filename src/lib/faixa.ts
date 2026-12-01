"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Hct, TonalPalette, hexFromArgb, sourceColorFromImage } from "@material/material-color-utilities";
import type { Musica } from "./catalogo";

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
let audio: HTMLAudioElement | null = null;

function definir(parcial: Partial<EstadoPlayer>) {
  estado = { ...estado, ...parcial };
  for (const o of ouvintes) o();
}

function garantirAudio(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.volume = 0.8;
  audio.addEventListener("timeupdate", () => {
    if (!audio) return;
    definir({ progresso: audio.duration ? audio.currentTime / audio.duration : 0, duracao: audio.duration || 30 });
  });
  audio.addEventListener("ended", () => definir({ tocando: false, progresso: 1 }));
  audio.addEventListener("pause", () => definir({ tocando: false }));
  audio.addEventListener("play", () => definir({ tocando: true }));
  return audio;
}

/** Toca a prévia da música; se já for a atual, alterna play/pausa. */
export function alternarPrevia(musica: Musica, faixa: Faixa) {
  if (!faixa.previa) return;
  const a = garantirAudio();
  if (estado.musica?.id === musica.id) {
    if (a.paused) {
      if (a.ended) a.currentTime = 0;
      a.play().catch(() => {});
    } else a.pause();
    return;
  }
  a.src = faixa.previa;
  a.play().catch(() => definir({ tocando: false }));
  definir({ musica, faixa, progresso: 0, tocando: true, cor: null });
  if (faixa.capa)
    corDaCapa(faixa.capa).then((cor) => {
      if (estado.musica?.id === musica.id) definir({ cor });
    });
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
