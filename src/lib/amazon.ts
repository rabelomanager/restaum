// Links de associado da Amazon (programa de Associados da Amazon.com.br, código resta1music-20).
// Regras que valem aqui: sem preço (só com a API de produtos), sem copiar imagens, link sempre
// identificado como indicação e rel="sponsored".

export const TAG_AMAZON = "resta1music-20";

/** Atributos de todo link de associado. */
export const ATRIBUTOS_LINK = { target: "_blank", rel: "sponsored nofollow noopener noreferrer" } as const;

/** Busca na Amazon com o código de associado. `musica`: departamento de CDs e Vinil. */
export function linkBusca(termos: string, musica = false): string {
  const q = new URLSearchParams({ k: termos, tag: TAG_AMAZON });
  if (musica) q.set("i", "popular");
  return `https://www.amazon.com.br/s?${q}`;
}

export function linkProduto(asin: string): string {
  return `https://www.amazon.com.br/dp/${asin}?tag=${TAG_AMAZON}`;
}

/** Artista principal para a busca: "Future feat. Drake" -> "Future"; duplas ficam inteiras. */
export function artistaDaLoja(artista: string): string {
  return artista.split(/\s+(?:feat\.?|ft\.?|featuring|part\.?|participação de|com)\s+/i)[0].trim();
}

export const linkVinil = (artista: string) => linkBusca(`${artistaDaLoja(artista)} vinil`, true);
export const linkCd = (artista: string) => linkBusca(`${artistaDaLoja(artista)} cd`, true);

export type Produto = { asin: string; nome: string; descricao: string; icone: string };

/** Prateleira "Monte seu som": escolhidos a dedo (todos com nota 4,5 ou mais em dez/2026). */
export const PRODUTOS: Produto[] = [
  { asin: "B0GM1LSHQF", nome: "Fone JBL Tune 530BT", descricao: "Bluetooth, até 76 h de bateria", icone: "headphones" },
  { asin: "B0FPNXM7TF", nome: "Caixa JBL Go Essential 2", descricao: "Portátil e resistente à água", icone: "speaker" },
  { asin: "B081Z6FQSW", nome: "Vitrola Chrome com Bluetooth", descricao: "Toca vinil e também do celular", icone: "album" },
  { asin: "B0DVMQVVDY", nome: "Fone Philips TAT1109", descricao: "Sem fio, até 24 h com o estojo", icone: "headphones" },
  { asin: "B085YDLGFR", nome: "Caixa i2GO Sound Go", descricao: "10 W, cabe na mochila", icone: "speaker" },
  { asin: "B07N3XJ66N", nome: "Toca-discos Audio-Technica LP60X", descricao: "Automático, para começar no vinil", icone: "album" },
];

export const AVISO_ASSOCIADO = "Como associado da Amazon, o Resta Um ganha com compras qualificadas.";
