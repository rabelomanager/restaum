"use client";

import { idDispositivo, lerProgresso } from "./progresso";
import { rpc, supabaseConfigurado } from "./rpc";

// Se as variáveis do Supabase não estiverem configuradas, o app roda em
// "modo local": os placares mostram só as escolhas deste aparelho.

export const modoOnline = supabaseConfigurado;

export type Totais = Record<string, number>; // musica_id -> votos

/** Envia o voto. Devolve uma mensagem para o jogador quando o placar geral recusa o voto. */
export async function votar(modulo: string, ano: number, musicaId: string): Promise<string | null> {
  if (!modoOnline) return null;
  const { error } = await rpc("votar", {
    p_modulo: modulo,
    p_ano: ano,
    p_musica_id: musicaId,
    p_dispositivo: idDispositivo(),
  });
  if (!error) return null;
  console.warn("[votar]", error.message);
  return "Não deu para registrar o voto no placar geral. Sua escolha ficou salva neste aparelho.";
}

function totaisLocais(modulo: string, ano?: number): Totais {
  const { escolhas } = lerProgresso(modulo);
  const t: Totais = {};
  for (const [a, id] of Object.entries(escolhas)) {
    if (ano !== undefined && Number(a) !== ano) continue;
    t[id] = (t[id] ?? 0) + 1;
  }
  return t;
}

type Linha = { musica_id: string; total: number };
const paraTotais = (linhas: Linha[]): Totais => Object.fromEntries(linhas.map((r) => [r.musica_id, r.total]));

export async function totaisDoAno(modulo: string, ano: number): Promise<Totais> {
  if (!modoOnline) return totaisLocais(modulo, ano);
  const { data, error } = await rpc<Linha[]>("totais_do_ano", { p_modulo: modulo, p_ano: ano });
  if (error || !data) {
    if (error) console.warn("[totais_do_ano]", error.message);
    return totaisLocais(modulo, ano);
  }
  return paraTotais(data);
}

/** Placar do módulo pela rota do site (cache de 5 min na CDN, poupa o Supabase). */
async function placar<T>(modulo: string, tipo: "totais" | "campeas", fresco = false): Promise<T | null> {
  try {
    const r = await fetch(`/api/placar?modulo=${encodeURIComponent(modulo)}&tipo=${tipo}${fresco ? "&fresco=1" : ""}`);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function totaisDoModulo(modulo: string): Promise<Totais> {
  if (!modoOnline) return totaisLocais(modulo);
  const data = await placar<Linha[]>(modulo, "totais");
  return data ? paraTotais(data) : totaisLocais(modulo);
}

export async function registrarCampeao(
  modulo: string,
  campeaoId: string,
  campeaoAno: number,
  participantes: number,
  rodadas: unknown,
): Promise<boolean> {
  if (!modoOnline) return false;
  const { error } = await rpc("registrar_mata_mata", {
    p_modulo: modulo,
    p_dispositivo: idDispositivo(),
    p_campeao_id: campeaoId,
    p_campeao_ano: campeaoAno,
    p_participantes: participantes,
    p_rodadas: rodadas,
  });
  if (error) console.warn("[registrar_mata_mata]", error.message);
  return !error;
}

/** `fresco`: logo depois de registrar a campeã, para ela já aparecer no ranking. */
export async function rankingMataMata(modulo: string, fresco = false): Promise<{ musica_id: string; vitorias: number }[]> {
  if (!modoOnline) return [];
  return (await placar<{ musica_id: string; vitorias: number }[]>(modulo, "campeas", fresco)) ?? [];
}
