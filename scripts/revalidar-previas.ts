// Confere de novo as prévias já geradas (scripts/previas-apple.json) com a regra atual de
// artista e título (src/lib/previas.ts), pelo nome da faixa guardado. As que não passam são
// tiradas do arquivo, para o gerador buscar de novo.  Uso: npm run previas:revalidar
import fs from "node:fs";
import path from "node:path";
import { catalogoCompleto } from "../src/lib/catalogo";
import { mesmoArtista, notaDoTitulo } from "../src/lib/previas";
import type { Musica } from "../src/lib/tipos";

const arquivo = path.join(process.cwd(), "scripts", "previas-apple.json");
const feitas: Record<string, { nome: string | null } | null> = JSON.parse(fs.readFileSync(arquivo, "utf8"));

const musicas = new Map<string, Musica>();
for (const { musicas: lista } of catalogoCompleto()) for (const m of lista) musicas.set(m.id, m);

let tiradas = 0;
for (const [id, r] of Object.entries(feitas)) {
  const m = musicas.get(id);
  if (!r) continue;
  // "Título - Artista" (o título pode ter " - ", então o artista é o último pedaço)
  const i = r.nome?.lastIndexOf(" - ") ?? -1;
  const titulo = i > 0 ? r.nome!.slice(0, i) : "";
  const artista = i > 0 ? r.nome!.slice(i + 3) : "";
  if (!m || !r.nome || !mesmoArtista(m.artista, artista) || notaDoTitulo(m.titulo, titulo) < 40) {
    console.log(`fora: ${m?.titulo} - ${m?.artista}  (achada: ${r.nome})`);
    delete feitas[id];
    tiradas++;
  }
}
fs.writeFileSync(arquivo, JSON.stringify(feitas, null, 1));
console.log(`${tiradas} tiradas para buscar de novo; ${Object.keys(feitas).length} continuam`);
