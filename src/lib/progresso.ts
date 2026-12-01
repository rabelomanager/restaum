"use client";

// Progresso do jogador salvo no navegador (por módulo). Funciona mesmo sem Supabase.

export type Progresso = {
  escolhas: Record<number, string>; // ano -> id da música salva
  anoAtual: number | null;
  decadas?: number[] | null; // décadas escolhidas antes de começar (ex.: [1980, 1990]); null/ausente = todas
};

/** Filtra os anos do módulo pelas décadas escolhidas pelo jogador. */
export function anosSelecionados(anos: number[], decadas: number[] | null | undefined): number[] {
  if (!decadas || decadas.length === 0) return anos;
  return anos.filter((a) => decadas.includes(Math.floor(a / 10) * 10));
}

export function decadasDosAnos(anos: number[]): number[] {
  return [...new Set(anos.map((a) => Math.floor(a / 10) * 10))];
}

const VERSAO = "v1";
const chave = (modulo: string) => `restaum:progresso:${VERSAO}:${modulo}`;

function ler<T>(k: string, padrao: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* modo privado / armazenamento cheio */
  }
}

export function lerProgresso(modulo: string): Progresso {
  return ler<Progresso>(chave(modulo), { escolhas: {}, anoAtual: null });
}

export function salvarEscolha(modulo: string, ano: number, musicaId: string, proximoAno: number | null) {
  const p = lerProgresso(modulo);
  p.escolhas[ano] = musicaId;
  p.anoAtual = proximoAno;
  gravar(chave(modulo), p);
  return p;
}

export function definirAnoAtual(modulo: string, ano: number | null) {
  const p = lerProgresso(modulo);
  p.anoAtual = ano;
  gravar(chave(modulo), p);
}

/** Começa um jogo novo com as décadas escolhidas (apaga as escolhas anteriores do módulo). */
export function iniciarJogo(modulo: string, decadas: number[] | null, primeiroAno: number) {
  const p: Progresso = { escolhas: {}, anoAtual: primeiroAno, decadas };
  gravar(chave(modulo), p);
  return p;
}

// ── Identificador anônimo do aparelho (1 voto por ano por aparelho) ──
export function idDispositivo(): string {
  const k = "restaum:dispositivo";
  try {
    let id = localStorage.getItem(k);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(k, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// ── Preferências ──
export function lerPreferencia<T>(nome: string, padrao: T): T {
  return ler<T>(`restaum:pref:${nome}`, padrao);
}
export function gravarPreferencia(nome: string, v: unknown) {
  gravar(`restaum:pref:${nome}`, v);
}

// ── Mata-mata ──
export type Confronto = { a: string; b: string | null; vencedor?: string };
export type MataMata = {
  rodadas: Confronto[][];
  campeao?: string;
  enviado?: boolean;
};

const chaveMM = (modulo: string) => `restaum:matamata:${VERSAO}:${modulo}`;

export function lerMataMata(modulo: string): MataMata | null {
  return ler<MataMata | null>(chaveMM(modulo), null);
}
export function gravarMataMata(modulo: string, mm: MataMata | null) {
  gravar(chaveMM(modulo), mm);
}
