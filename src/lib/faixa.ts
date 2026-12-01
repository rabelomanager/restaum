"use client";

import { useEffect, useState } from "react";
import type { Musica } from "./catalogo";

export type Faixa = { capa: string | null; previa: string | null; link: string | null };

const cache = new Map<string, Promise<Faixa>>();

export function carregarFaixa(m: Pick<Musica, "id" | "titulo" | "artista">): Promise<Faixa> {
  let p = cache.get(m.id);
  if (!p) {
    const qs = new URLSearchParams({ titulo: m.titulo, artista: m.artista });
    p = fetch(`/api/faixa?${qs}`)
      .then((r) => (r.ok ? (r.json() as Promise<Faixa>) : { capa: null, previa: null, link: null }))
      .catch(() => ({ capa: null, previa: null, link: null }));
    cache.set(m.id, p);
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

// ── Player global de prévias (uma música tocando por vez) ──
let audio: HTMLAudioElement | null = null;
let tocandoId: string | null = null;
const ouvintes = new Set<(id: string | null) => void>();

function avisar() {
  for (const o of ouvintes) o(tocandoId);
}

export function alternarPrevia(id: string, url: string) {
  if (!audio) {
    audio = new Audio();
    audio.volume = 0.7;
    audio.addEventListener("ended", () => {
      tocandoId = null;
      avisar();
    });
  }
  if (tocandoId === id) {
    audio.pause();
    tocandoId = null;
  } else {
    audio.src = url;
    audio.play().catch(() => {
      tocandoId = null;
      avisar();
    });
    tocandoId = id;
  }
  avisar();
}

export function pararPrevia() {
  audio?.pause();
  tocandoId = null;
  avisar();
}

export function useTocando(): string | null {
  const [id, setId] = useState<string | null>(tocandoId);
  useEffect(() => {
    ouvintes.add(setId);
    return () => {
      ouvintes.delete(setId);
    };
  }, []);
  return id;
}
