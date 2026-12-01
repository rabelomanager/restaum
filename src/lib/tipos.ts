// Tipos compartilhados entre servidor e navegador (sem dados).
import type { Genero, Origem } from "./generos";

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
 * - tipo "estilo": um estilo, ou estilos parecidos juntados (ex.: Pagode & Samba).
 *   Só fica ativo com pelo menos 10 anos jogáveis.
 */
export type Modulo = {
  slug: string;
  nome: string;
  nomeCurto: string;
  tipo: "principal" | "estilo";
  origem: Origem;
  generos: Genero[]; // vazio nos principais
  ativo: boolean;
  pronto: boolean; // tem anos suficientes; vira ativo quando os estilos forem liberados
  totalAnos: number;
  totalMusicas: number;
};

/** O mínimo que as telas do navegador precisam saber do módulo. */
export type ModuloInfo = Pick<Modulo, "slug" | "nome" | "tipo" | "origem">;

/** Agrupa músicas por ano, em ordem crescente de ano. */
export function agruparPorAno(musicas: Musica[]): Map<number, Musica[]> {
  const mapa = new Map<number, Musica[]>();
  for (const m of musicas) {
    const lista = mapa.get(m.ano) ?? [];
    lista.push(m);
    mapa.set(m.ano, lista);
  }
  return new Map([...mapa.entries()].sort((a, b) => a[0] - b[0]));
}
