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
  sessionStorage.setItem(K_VERIFIER, verifier);
  sessionStorage.setItem(K_PEDIDO, JSON.stringify(pedido));

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: ESCOPOS,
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

async function api<T>(token: string, caminho: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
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
  aoProgredir?: (feitas: number, total: number) => void,
): Promise<ResultadoSpotify> {
  const pedidoRaw = sessionStorage.getItem(K_PEDIDO);
  if (!pedidoRaw) throw new Error("Não encontrei a lista de músicas. Volte e tente de novo.");
  const pedido = JSON.parse(pedidoRaw) as PedidoPlaylist;
  const token = await trocarCodigo(code);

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
  } catch {
    // Endpoint antigo, caso o novo não esteja disponível.
    const me = await api<{ id: string }>(token, "/me");
    playlist = await api<Playlist>(token, `/users/${encodeURIComponent(me.id)}/playlists`, { method: "POST", body: corpo });
  }

  for (let i = 0; i < uris.length; i += 100) {
    const lote = JSON.stringify({ uris: uris.slice(i, i + 100) });
    try {
      await api(token, `/playlists/${playlist.id}/items`, { method: "POST", body: lote });
    } catch {
      await api(token, `/playlists/${playlist.id}/tracks`, { method: "POST", body: lote });
    }
  }

  sessionStorage.removeItem(K_VERIFIER);
  sessionStorage.removeItem(K_PEDIDO);
  return { url: playlist.external_urls.spotify, encontradas: uris.length, total: pedido.musicas.length, voltarPara: pedido.voltarPara };
}
