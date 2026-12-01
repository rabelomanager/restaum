// Taxonomia de estilos musicais.
// Toda música do catálogo tem exatamente um `genero`. Os módulos por estilo
// (ex.: /sertanejo, /funk, /rock) serão criados a partir destes slugs — veja
// `MODULOS` em src/lib/catalogo.ts.

export type Origem = "internacional" | "brasil";

export const GENEROS = {
  // ── Internacionais ──────────────────────────────────────────────
  pop: { nome: "Pop", origem: "internacional" },
  rock: { nome: "Rock", origem: "internacional" },
  "hip-hop": { nome: "Hip-Hop / Rap", origem: "internacional" },
  rnb: { nome: "R&B", origem: "internacional" },
  "soul-funk": { nome: "Soul / Funk", origem: "internacional" },
  disco: { nome: "Disco", origem: "internacional" },
  eletronica: { nome: "Eletrônica / Dance", origem: "internacional" },
  country: { nome: "Country", origem: "internacional" },
  latina: { nome: "Latina", origem: "internacional" },
  metal: { nome: "Metal", origem: "internacional" },
  reggae: { nome: "Reggae", origem: "internacional" },
  folk: { nome: "Folk", origem: "internacional" },
  "k-pop": { nome: "K-Pop", origem: "internacional" },

  // ── Brasileiros ─────────────────────────────────────────────────
  sertanejo: { nome: "Sertanejo", origem: "brasil" },
  funk: { nome: "Funk", origem: "brasil" },
  mpb: { nome: "MPB", origem: "brasil" },
  samba: { nome: "Samba", origem: "brasil" },
  pagode: { nome: "Pagode", origem: "brasil" },
  axe: { nome: "Axé", origem: "brasil" },
  forro: { nome: "Forró", origem: "brasil" },
  piseiro: { nome: "Piseiro", origem: "brasil" },
  arrocha: { nome: "Arrocha", origem: "brasil" },
  brega: { nome: "Brega", origem: "brasil" },
  "rock-nacional": { nome: "Rock Nacional", origem: "brasil" },
  "pop-br": { nome: "Pop Nacional", origem: "brasil" },
  "rap-br": { nome: "Rap Nacional", origem: "brasil" },
  "trap-br": { nome: "Trap Nacional", origem: "brasil" },
  gospel: { nome: "Gospel", origem: "brasil" },
  "bossa-nova": { nome: "Bossa Nova", origem: "brasil" },
  "soul-br": { nome: "Soul / Black Music BR", origem: "brasil" },
  "eletronica-br": { nome: "Eletrônica BR", origem: "brasil" },
  "reggae-br": { nome: "Reggae BR", origem: "brasil" },
  infantil: { nome: "Infantil", origem: "brasil" },
} as const satisfies Record<string, { nome: string; origem: Origem }>;

export type Genero = keyof typeof GENEROS;

export function nomeGenero(g: Genero): string {
  return GENEROS[g]?.nome ?? g;
}

export function generosDaOrigem(origem: Origem): Genero[] {
  return (Object.keys(GENEROS) as Genero[]).filter((g) => GENEROS[g].origem === origem);
}

export function isGenero(v: string): v is Genero {
  return v in GENEROS;
}
