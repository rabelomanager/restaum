"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { idDispositivo, lerProgresso } from "./progresso";

// Se as variáveis do Supabase não estiverem configuradas, o app roda em
// "modo local": os placares mostram só as escolhas deste aparelho.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Chave publicável (sb_publishable_...). Aceita o nome antigo por compatibilidade.
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cliente: SupabaseClient | null = null;
function sb(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  cliente ??= createClient(url, anonKey, { auth: { persistSession: false } });
  return cliente;
}

export const modoOnline = Boolean(url && anonKey);

export type Totais = Record<string, number>; // musica_id -> votos

/** Envia o voto. Devolve uma mensagem para o jogador quando o placar geral recusa o voto. */
export async function votar(modulo: string, ano: number, musicaId: string): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  const { error } = await c.rpc("votar", {
    p_modulo: modulo,
    p_ano: ano,
    p_musica_id: musicaId,
    p_dispositivo: idDispositivo(),
  });
  if (!error) return null;
  console.warn("[votar]", error.message);
  // 53400 = limite de votos por endereço (definido no banco)
  return error.code === "53400"
    ? "Muitos votos vindos da sua rede agora. Sua escolha ficou salva aqui, mas não entrou no placar geral."
    : "Não deu para registrar o voto no placar geral. Sua escolha ficou salva neste aparelho.";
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

export async function totaisDoAno(modulo: string, ano: number): Promise<Totais> {
  const c = sb();
  if (!c) return totaisLocais(modulo, ano);
  const { data, error } = await c.rpc("totais_do_ano", { p_modulo: modulo, p_ano: ano });
  if (error) {
    console.warn("[totais_do_ano]", error.message);
    return totaisLocais(modulo, ano);
  }
  return Object.fromEntries((data as { musica_id: string; total: number }[]).map((r) => [r.musica_id, r.total]));
}

export async function totaisDoModulo(modulo: string): Promise<Totais> {
  const c = sb();
  if (!c) return totaisLocais(modulo);
  const { data, error } = await c.rpc("totais_do_modulo", { p_modulo: modulo });
  if (error) {
    console.warn("[totais_do_modulo]", error.message);
    return totaisLocais(modulo);
  }
  return Object.fromEntries((data as { musica_id: string; total: number }[]).map((r) => [r.musica_id, r.total]));
}

export async function registrarCampeao(
  modulo: string,
  campeaoId: string,
  campeaoAno: number,
  participantes: number,
  rodadas: unknown,
): Promise<boolean> {
  const c = sb();
  if (!c) return false;
  const { error } = await c.rpc("registrar_mata_mata", {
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

export async function rankingMataMata(modulo: string): Promise<{ musica_id: string; vitorias: number }[]> {
  const c = sb();
  if (!c) return [];
  const { data, error } = await c.rpc("ranking_mata_mata", { p_modulo: modulo });
  if (error) {
    console.warn("[ranking_mata_mata]", error.message);
    return [];
  }
  return data as { musica_id: string; vitorias: number }[];
}
