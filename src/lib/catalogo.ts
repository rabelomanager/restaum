// Listas por ANO DE LANÇAMENTO: as 10 mais tocadas entre as lançadas em cada ano.
import internacionalJson from "@/data/internacional.json";
import brasilJson from "@/data/brasil.json";
import { GENEROS, isGenero, type Genero, type Origem } from "./generos";

export type Musica = {
  id: string;
  ano: number;
  titulo: string;
  artista: string;
  genero: Genero;
  origem: Origem;
};

/**
 * Um módulo é uma "edição" do jogo com seu próprio placar.
 * - tipo "principal": todas as músicas de uma origem (gringas / brasileiras).
 * - tipo "estilo": filtra por um ou mais gêneros. Ficam com `ativo: false`
 *   até serem lançados; basta virar `true` para a rota /<slug> existir.
 */
export type Modulo = {
  slug: string;
  nome: string;
  nomeCurto: string;
  descricao: string;
  tipo: "principal" | "estilo";
  origem: Origem;
  generos?: Genero[];
  ativo: boolean;
};

export const MODULOS: Modulo[] = [
  {
    slug: "internacionais",
    nome: "Músicas Internacionais",
    nomeCurto: "Gringas",
    descricao: "As 10 maiores músicas internacionais de cada ano, de 1970 até hoje.",
    tipo: "principal",
    origem: "internacional",
    ativo: true,
  },
  {
    slug: "brasileiras",
    nome: "Músicas Brasileiras",
    nomeCurto: "Brasileiras",
    descricao: "As 10 músicas brasileiras mais tocadas de cada ano, de 1970 até hoje.",
    tipo: "principal",
    origem: "brasil",
    ativo: true,
  },
  // ── Módulos por estilo (em breve) ───────────────────────────────
  { slug: "sertanejo", nome: "Sertanejo", nomeCurto: "Sertanejo", descricao: "", tipo: "estilo", origem: "brasil", generos: ["sertanejo"], ativo: false },
  { slug: "funk", nome: "Funk", nomeCurto: "Funk", descricao: "", tipo: "estilo", origem: "brasil", generos: ["funk"], ativo: false },
  { slug: "pagode-e-samba", nome: "Pagode & Samba", nomeCurto: "Pagode", descricao: "", tipo: "estilo", origem: "brasil", generos: ["pagode", "samba"], ativo: false },
  { slug: "mpb", nome: "MPB & Bossa", nomeCurto: "MPB", descricao: "", tipo: "estilo", origem: "brasil", generos: ["mpb", "bossa-nova"], ativo: false },
  { slug: "rock-nacional", nome: "Rock Nacional", nomeCurto: "Rock BR", descricao: "", tipo: "estilo", origem: "brasil", generos: ["rock-nacional"], ativo: false },
  { slug: "rap-pop-rnb", nome: "Rap / Pop / R&B", nomeCurto: "Rap/Pop/R&B", descricao: "", tipo: "estilo", origem: "internacional", generos: ["hip-hop", "pop", "rnb"], ativo: false },
  { slug: "rock", nome: "Rock & Metal", nomeCurto: "Rock", descricao: "", tipo: "estilo", origem: "internacional", generos: ["rock", "metal"], ativo: false },
];

export const MODULOS_ATIVOS = MODULOS.filter((m) => m.ativo);

export function getModulo(slug: string): Modulo | undefined {
  return MODULOS.find((m) => m.slug === slug && m.ativo);
}

function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function criarMusica(ano: number, titulo: string, artista: string, genero: string, origem: Origem): Musica {
  const g: Genero = isGenero(genero) ? genero : origem === "brasil" ? "pop-br" : "pop";
  return {
    // O id é estável (não depende da posição na lista) para não embaralhar votos
    // quando a ordem mudar.
    id: `${ano}-${slugify(titulo)}-${slugify(artista).slice(0, 24)}`,
    ano,
    titulo,
    artista,
    genero: g,
    origem,
  };
}

// Formato dos arquivos de dados: { "1970": { "songs": [{ title, artist, genre, released? }] } }
type ListaJson = Record<string, { source?: string; songs: { title: string; artist: string; genre: string; released?: string }[] }>;

function carregar(lista: ListaJson, origem: Origem): Musica[] {
  return Object.entries(lista).flatMap(([ano, { songs }]) =>
    songs.map((s) => criarMusica(Number(ano), s.title, s.artist, s.genre, origem)),
  );
}

const TODAS: Musica[] = [
  ...carregar(internacionalJson as ListaJson, "internacional"),
  ...carregar(brasilJson as ListaJson, "brasil"),
];

const POR_ID = new Map(TODAS.map((m) => [m.id, m]));

export function getMusica(id: string): Musica | undefined {
  return POR_ID.get(id);
}

/** Músicas do módulo agrupadas por ano (só anos com 2+ músicas, para haver escolha). */
export function musicasPorAno(modulo: Modulo): Map<number, Musica[]> {
  const mapa = new Map<number, Musica[]>();
  for (const m of TODAS) {
    if (m.origem !== modulo.origem) continue;
    if (modulo.generos && !modulo.generos.includes(m.genero)) continue;
    const lista = mapa.get(m.ano) ?? [];
    lista.push(m);
    mapa.set(m.ano, lista);
  }
  for (const [ano, lista] of mapa) if (lista.length < 2) mapa.delete(ano);
  return new Map([...mapa.entries()].sort((a, b) => a[0] - b[0]));
}

export function anosDoModulo(modulo: Modulo): number[] {
  return [...musicasPorAno(modulo).keys()];
}

/** Contagem de músicas por gênero dentro de um módulo — útil para planejar os módulos por estilo. */
export function generosNoModulo(modulo: Modulo): { genero: Genero; nome: string; total: number }[] {
  const cont = new Map<Genero, number>();
  for (const lista of musicasPorAno(modulo).values())
    for (const m of lista) cont.set(m.genero, (cont.get(m.genero) ?? 0) + 1);
  return [...cont.entries()]
    .map(([genero, total]) => ({ genero, nome: GENEROS[genero].nome, total }))
    .sort((a, b) => b.total - a.total);
}
