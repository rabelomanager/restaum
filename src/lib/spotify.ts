"use client";

// Exporta as escolhas do jogador para uma playlist no Spotify.
// Usa o fluxo "Authorization Code + PKCE" (sem client secret, roda só no navegador).
// Requer NEXT_PUBLIC_SPOTIFY_CLIENT_ID e o Redirect URI <site>/spotify/callback
// cadastrado no app do Spotify Developer Dashboard.

const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID;
const ESCOPOS = "playlist-modify-private playlist-modify-public";
const API = "https://api.spotify.com/v1";

export const spotifyConfigurado = Boolean(CLIENT_ID);

export type PedidoPlaylist = {
  nome: string;
  descricao: string;
  musicas: { titulo: string; artista: string }[];
  voltarPara: string;
};

const K_VERIFIER = "restaum:spotify:verifier";
const K_PEDIDO = "restaum:spotify:pedido";
const K_STATE = "restaum:spotify:state";

/** Só aceita caminhos internos (evita redirecionar para outro site). */
export function caminhoInterno(c: unknown): string {
  return typeof c === "string" && /^\/[A-Za-z0-9/_-]*$/.test(c) && !c.startsWith("//") ? c : "/";
}

function redirectUri() {
  return `${window.location.origin}/spotify/callback`;
}

function base64url(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function iniciarExportacaoSpotify(pedido: PedidoPlaylist) {
  if (!CLIENT_ID) throw new Error("Spotify não configurado");
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  // "state" aleatório: o retorno só é aceito se vier deste mesmo pedido (proteção contra CSRF).
  const state = base64url(crypto.getRandomValues(new Uint8Array(24)));
  sessionStorage.setItem(K_VERIFIER, verifier);
  sessionStorage.setItem(K_STATE, state);
  sessionStorage.setItem(K_PEDIDO, JSON.stringify({ ...pedido, voltarPara: caminhoInterno(pedido.voltarPara) }));

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: ESCOPOS,
    state,
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function trocarCodigo(code: string): Promise<string> {
  const verifier = sessionStorage.getItem(K_VERIFIER);
  if (!verifier || !CLIENT_ID) throw new Error("Sessão de login do Spotify expirou. Tente de novo.");
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  });
  if (!r.ok) throw new Error("Não foi possível entrar no Spotify.");
  const j = (await r.json()) as { access_token: string };
  return j.access_token;
}

async function api<T>(token: string, caminho: string, init?: RequestInit, tentativa = 0): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
  if (r.status === 429 && tentativa < 3) {
    // limite do Spotify: espera o tempo pedido e tenta de novo
    const espera = Math.min(Number(r.headers.get("Retry-After")) || 2, 10);
    await new Promise((ok) => setTimeout(ok, espera * 1000));
    return api<T>(token, caminho, init, tentativa + 1);
  }
  if (!r.ok) {
    const err = new Error(`Spotify ${r.status} em ${caminho}`) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return r.status === 204 ? (undefined as T) : ((await r.json()) as T);
}

function limpar(s: string) {
  return s.replace(/\(.*?\)/g, " ").replace(/\b(feat\.?|featuring)\b.*$/i, " ").replace(/\s+/g, " ").trim();
}

async function buscarFaixa(token: string, titulo: string, artista: string): Promise<string | null> {
  const a = limpar(artista).split(/\s*(?:&|,| e | x )\s*/i)[0];
  for (const q of [`track:${limpar(titulo)} artist:${a}`, `${limpar(titulo)} ${a}`]) {
    const j = await api<{ tracks: { items: { uri: string }[] } }>(
      token,
      `/search?type=track&limit=1&market=BR&q=${encodeURIComponent(q)}`,
    ).catch(() => null);
    const uri = j?.tracks.items[0]?.uri;
    if (uri) return uri;
  }
  return null;
}

export type ResultadoSpotify = { url: string; encontradas: number; total: number; voltarPara: string };

/** Chamado na página /spotify/callback. */
export async function concluirExportacaoSpotify(
  code: string,
  state: string | null,
  aoProgredir?: (feitas: number, total: number) => void,
): Promise<ResultadoSpotify> {
  const esperado = sessionStorage.getItem(K_STATE);
  sessionStorage.removeItem(K_STATE);
  if (!esperado || state !== esperado) throw new Error("Login do Spotify inválido ou expirado. Tente de novo.");

  const pedidoRaw = sessionStorage.getItem(K_PEDIDO);
  if (!pedidoRaw) throw new Error("Não encontrei a lista de músicas. Volte e tente de novo.");
  const pedido = JSON.parse(pedidoRaw) as PedidoPlaylist;
  if (!Array.isArray(pedido.musicas)) throw new Error("Lista de músicas inválida.");
  pedido.musicas = pedido.musicas.slice(0, 100);
  let token: string;
  try {
    token = await trocarCodigo(code);
  } finally {
    // o verifier vale para uma troca só
    sessionStorage.removeItem(K_VERIFIER);
  }

  try {
    return await criarPlaylist(token, pedido, aoProgredir);
  } finally {
    sessionStorage.removeItem(K_PEDIDO);
  }
}

async function criarPlaylist(
  token: string,
  pedido: PedidoPlaylist,
  aoProgredir?: (feitas: number, total: number) => void,
): Promise<ResultadoSpotify> {
  const uris: string[] = [];
  for (let i = 0; i < pedido.musicas.length; i++) {
    const uri = await buscarFaixa(token, pedido.musicas[i].titulo, pedido.musicas[i].artista);
    if (uri) uris.push(uri);
    aoProgredir?.(i + 1, pedido.musicas.length);
  }

  const corpo = JSON.stringify({ name: pedido.nome, description: pedido.descricao, public: false });
  type Playlist = { id: string; external_urls: { spotify: string } };
  let playlist: Playlist;
  try {
    playlist = await api<Playlist>(token, "/me/playlists", { method: "POST", body: corpo });
  } catch (e) {
    // Endpoint antigo, caso o novo não esteja disponível.
    const status = (e as { status?: number }).status;
    if (status !== 404 && status !== 405) throw e;
    const me = await api<{ id: string }>(token, "/me");
    playlist = await api<Playlist>(token, `/users/${encodeURIComponent(me.id)}/playlists`, { method: "POST", body: corpo });
  }

  for (let i = 0; i < uris.length; i += 100) {
    const lote = JSON.stringify({ uris: uris.slice(i, i + 100) });
    try {
      await api(token, `/playlists/${playlist.id}/items`, { method: "POST", body: lote });
    } catch (e) {
      // endpoint antigo só se o novo não existir
      if ((e as { status?: number }).status !== 404) throw e;
      await api(token, `/playlists/${playlist.id}/tracks`, { method: "POST", body: lote });
    }
  }

  const url = /^https:\/\/open\.spotify\.com\//.test(playlist.external_urls.spotify) ? playlist.external_urls.spotify : "https://open.spotify.com/";
  return { url, encontradas: uris.length, total: pedido.musicas.length, voltarPara: caminhoInterno(pedido.voltarPara) };
}
