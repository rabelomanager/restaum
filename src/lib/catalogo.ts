import "server-only";
// Listas por ANO DE LANÇAMENTO DO SINGLE: as 10 mais tocadas entre as lançadas em cada ano.
import internacionalJson from "@/data/internacional.json";
import brasilJson from "@/data/brasil.json";
import { ARQUIVOS_ESTILO, type ArquivoEstilo } from "@/data/estilos";
import { GENEROS, isGenero, type Genero, type Origem } from "./generos";
import { agruparPorAno, type Modulo, type Musica } from "./tipos";

export type { Modulo, Musica } from "./tipos";

/** Um estilo (ou grupo de estilos parecidos) só vira módulo ativo com pelo menos isto de anos. */
export const MIN_ANOS_MODULO = 10;

/** Chave geral dos módulos por estilo. Desligado: o site começa só com Nacionais e Internacionais. */
export const ESTILOS_LIBERADOS = false;
const MIN_MUSICAS_ANO = 5;
const MAX_MUSICAS_ANO = 10;

/**
 * Módulos por estilo. Estilos pequenos e parecidos são juntados num módulo só.
 * Em anos com mais de um estilo, as músicas se alternam entre as listas
 * (cada uma já vem da mais ouvida para a menos ouvida) até completar 10.
 */
const GRUPOS: { slug: string; nome: string; nomeCurto?: string; generos: Genero[] }[] = [
  // Brasileiros
  { slug: "sertanejo", nome: "Sertanejo", generos: ["sertanejo"] },
  { slug: "funk", nome: "Funk", generos: ["funk"] },
  { slug: "pagode-e-samba", nome: "Pagode & Samba", generos: ["pagode", "samba"] },
  { slug: "mpb", nome: "MPB, Bossa & Soul", nomeCurto: "MPB", generos: ["mpb", "bossa-nova", "soul-br"] },
  { slug: "rock-nacional", nome: "Rock Nacional", generos: ["rock-nacional"] },
  { slug: "pop-br", nome: "Pop Nacional", generos: ["pop-br"] },
  { slug: "rap-e-trap", nome: "Rap & Trap Nacional", nomeCurto: "Rap & Trap", generos: ["rap-br", "trap-br"] },
  { slug: "axe", nome: "Axé", generos: ["axe"] },
  { slug: "forro-e-piseiro", nome: "Forró & Piseiro", generos: ["forro", "piseiro"] },
  { slug: "brega-e-arrocha", nome: "Brega & Arrocha", generos: ["brega", "arrocha"] },
  { slug: "gospel", nome: "Gospel", generos: ["gospel"] },
  { slug: "infantil", nome: "Infantil", generos: ["infantil"] },
  { slug: "eletronica-br", nome: "Eletrônica Nacional", generos: ["eletronica-br"] },
  { slug: "reggae-br", nome: "Reggae Nacional", generos: ["reggae-br"] },
  // Internacionais
  { slug: "pop", nome: "Pop", generos: ["pop"] },
  { slug: "k-pop", nome: "K-Pop", generos: ["k-pop"] },
  { slug: "rnb-e-soul", nome: "R&B & Soul", generos: ["rnb", "soul-funk"] },
  { slug: "hip-hop", nome: "Hip-Hop", generos: ["hip-hop"] },
  { slug: "rock", nome: "Rock", generos: ["rock"] },
  { slug: "metal", nome: "Metal", generos: ["metal"] },
  { slug: "country-e-folk", nome: "Country & Folk", generos: ["country", "folk"] },
  { slug: "eletronica-e-disco", nome: "Eletrônica & Disco", generos: ["eletronica", "disco"] },
  { slug: "latina-e-reggae", nome: "Latina & Reggae", generos: ["latina", "reggae"] },
];

function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

/** O id não depende da lista nem da posição: a mesma música tem o mesmo id em todos os módulos. */
export function idMusica(ano: number, titulo: string, artista: string): string {
  return `${ano}-${slugify(titulo)}-${slugify(artista).slice(0, 24)}`;
}

function criarMusica(ano: number, titulo: string, artista: string, genero: string, origem: Origem): Musica {
  const g: Genero = isGenero(genero) ? genero : origem === "brasil" ? "pop-br" : "pop";
  return { id: idMusica(ano, titulo, artista), ano, titulo, artista, genero: g, origem };
}

type ListaJson = Record<string, { songs: { title: string; artist: string; genre: string }[] }>;

function carregarPrincipal(lista: ListaJson, origem: Origem): Musica[] {
  return Object.entries(lista).flatMap(([ano, { songs }]) =>
    songs.map((s) => criarMusica(Number(ano), s.title, s.artist, s.genre, origem)),
  );
}

// ── Módulos principais ────────────────────────────────────────────
const PRINCIPAIS: { slug: string; nome: string; nomeCurto: string; origem: Origem; musicas: Musica[] }[] = [
  {
    slug: "internacionais",
    nome: "Músicas Internacionais",
    nomeCurto: "Gringas",
    origem: "internacional",
    musicas: carregarPrincipal(internacionalJson as ListaJson, "internacional"),
  },
  {
    slug: "brasileiras",
    nome: "Músicas Brasileiras",
    nomeCurto: "Brasileiras",
    origem: "brasil",
    musicas: carregarPrincipal(brasilJson as ListaJson, "brasil"),
  },
];

// ── Módulos por estilo ────────────────────────────────────────────
const POR_GENERO = new Map<string, ArquivoEstilo>(ARQUIVOS_ESTILO.map((a) => [a.genero, a]));

function musicasDoGrupo(generos: Genero[]): Musica[] {
  const arquivos = generos.map((g) => POR_GENERO.get(g)).filter((a): a is ArquivoEstilo => Boolean(a));
  const anos = new Set(arquivos.flatMap((a) => Object.keys(a.anos)));
  const resultado: Musica[] = [];
  for (const anoTxt of [...anos].sort()) {
    const ano = Number(anoTxt);
    const listas = arquivos.map((a) =>
      (a.anos[anoTxt]?.songs ?? []).map((s) => criarMusica(ano, s.title, s.artist, a.genero, a.origem)),
    );
    // alterna entre os estilos, da mais ouvida para a menos ouvida
    const doAno: Musica[] = [];
    const vistos = new Set<string>();
    for (let i = 0; doAno.length < MAX_MUSICAS_ANO && listas.some((l) => i < l.length); i++)
      for (const l of listas) {
        const m = l[i];
        if (m && !vistos.has(m.id) && doAno.length < MAX_MUSICAS_ANO) {
          vistos.add(m.id);
          doAno.push(m);
        }
      }
    if (doAno.length >= MIN_MUSICAS_ANO) resultado.push(...doAno);
  }
  return resultado;
}

const MUSICAS_POR_MODULO = new Map<string, Musica[]>();

function montarModulo(
  slug: string,
  nome: string,
  nomeCurto: string,
  tipo: Modulo["tipo"],
  origem: Origem,
  generos: Genero[],
  musicas: Musica[],
): Modulo {
  MUSICAS_POR_MODULO.set(slug, musicas);
  const totalAnos = agruparPorAno(musicas).size;
  return {
    slug,
    nome,
    nomeCurto,
    tipo,
    origem,
    generos,
    totalAnos,
    totalMusicas: musicas.length,
    ativo: tipo === "principal" || (ESTILOS_LIBERADOS && totalAnos >= MIN_ANOS_MODULO),
    pronto: tipo === "principal" || totalAnos >= MIN_ANOS_MODULO,
  };
}

export const MODULOS: Modulo[] = [
  ...PRINCIPAIS.map((p) => montarModulo(p.slug, p.nome, p.nomeCurto, "principal", p.origem, [], p.musicas)),
  ...GRUPOS.map((g) => {
    const origem = GENEROS[g.generos[0]].origem;
    return montarModulo(g.slug, g.nome, g.nomeCurto ?? g.nome, "estilo", origem, g.generos, musicasDoGrupo(g.generos));
  }),
];

export const MODULOS_ATIVOS = MODULOS.filter((m) => m.ativo);

export function getModulo(slug: string): Modulo | undefined {
  return MODULOS.find((m) => m.slug === slug && m.ativo);
}

/** Músicas do módulo (o que a página manda para o navegador). */
export function musicasDoModulo(m: Modulo): Musica[] {
  return MUSICAS_POR_MODULO.get(m.slug) ?? [];
}

export function musicasPorAno(m: Modulo): Map<number, Musica[]> {
  return agruparPorAno(musicasDoModulo(m));
}

export function anosDoModulo(m: Modulo): number[] {
  return [...musicasPorAno(m).keys()];
}

// Busca por id em qualquer módulo (usada pelas rotas de API). A versão do catálogo principal tem prioridade.
const POR_ID = new Map<string, Musica>();
for (const m of MODULOS) for (const x of musicasDoModulo(m)) if (!POR_ID.has(x.id)) POR_ID.set(x.id, x);

export function getMusica(id: string): Musica | undefined {
  return POR_ID.get(id);
}

/** Todas as músicas válidas de cada módulo ativo (para gerar o catálogo do banco). */
export function catalogoCompleto(): { modulo: Modulo; musicas: Musica[] }[] {
  return MODULOS_ATIVOS.map((modulo) => ({ modulo, musicas: musicasDoModulo(modulo) }));
}

export function generosNoModulo(modulo: Modulo): { genero: Genero; nome: string; total: number }[] {
  const cont = new Map<Genero, number>();
  for (const m of musicasDoModulo(modulo)) cont.set(m.genero, (cont.get(m.genero) ?? 0) + 1);
  return [...cont.entries()]
    .map(([genero, total]) => ({ genero, nome: GENEROS[genero].nome, total }))
    .sort((a, b) => b.total - a.total);
}
