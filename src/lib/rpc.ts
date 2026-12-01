// Chamada direta às funções do banco (Supabase/PostgREST), sem a biblioteca supabase-js.
// Funciona no navegador (chave publicável) e no servidor (chave secreta, só em rotas).

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(URL_SUPABASE && CHAVE_PUBLICA);

export type ErroRpc = { code?: string; message: string };
export type RespostaRpc<T> = { data: T | null; error: ErroRpc | null };

/**
 * Chama public.<funcao>(args). `chave` troca a chave publicável pela secreta (só no servidor).
 * `consulta`: filtros e paginação do PostgREST sobre o resultado, por exemplo
 *   { musica_id: "eq.x" } ou { order: "musica_id", offset: "0", limit: "1000" }
 *   (o Supabase entrega no máximo 1.000 linhas por vez).
 */
export async function rpc<T>(
  funcao: string,
  args: Record<string, unknown>,
  chave?: string,
  consulta?: Record<string, string>,
): Promise<RespostaRpc<T>> {
  const k = chave ?? CHAVE_PUBLICA;
  if (!URL_SUPABASE || !k) return { data: null, error: { message: "Supabase não configurado" } };
  try {
    const faixa = consulta ? `?${new URLSearchParams(consulta)}` : "";
    const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/${encodeURIComponent(funcao)}${faixa}`, {
      method: "POST",
      headers: { apikey: k, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (r.status === 204) return { data: null, error: null };
    const corpo = await r.json().catch(() => null);
    if (!r.ok) {
      const e = (corpo ?? {}) as Partial<ErroRpc>;
      return { data: null, error: { code: e.code, message: e.message ?? `HTTP ${r.status}` } };
    }
    return { data: corpo as T, error: null };
  } catch (e) {
    return { data: null, error: { message: e instanceof Error ? e.message : "falha de rede" } };
  }
}
