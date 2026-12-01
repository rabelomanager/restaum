// Confere a base por estilo (src/data/estilos/*.json):
// formato, ano de lançamento, músicas repetidas entre estilos e conflitos com o catálogo principal.
// Uso: node scripts/validar-estilos.mjs
import { readFileSync, readdirSync } from "node:fs";

const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const chave = (t, a) => `${slug(t)}|${slug(a)}`;

// catálogo principal: título+artista -> ano
const principal = new Map();
for (const f of ["src/data/internacional.json", "src/data/brasil.json"])
  for (const [ano, { songs }] of Object.entries(JSON.parse(readFileSync(f, "utf8"))))
    for (const s of songs) principal.set(chave(s.title, s.artist), Number(ano));

const dono = new Map(); // música -> estilos onde aparece
const erros = [];
const linhas = [];
for (const arq of readdirSync("src/data/estilos").filter((f) => f.endsWith(".json")).sort()) {
  const d = JSON.parse(readFileSync(`src/data/estilos/${arq}`, "utf8"));
  const anos = Object.keys(d.anos ?? {});
  let total = 0, reus = 0, cheios = 0;
  for (const ano of anos) {
    const songs = d.anos[ano].songs;
    if (songs.length < 5 || songs.length > 10) erros.push(`${arq} ${ano}: ${songs.length} músicas`);
    if (songs.length === 10) cheios++;
    for (const s of songs) {
      total++;
      if (!String(s.released ?? "").startsWith(ano)) erros.push(`${arq} ${ano}: data ${s.released} em "${s.title}"`);
      const k = chave(s.title, s.artist);
      if (principal.has(k)) {
        reus++;
        if (principal.get(k) !== Number(ano)) erros.push(`${arq}: "${s.title}" em ${ano}, catálogo diz ${principal.get(k)}`);
      }
      dono.set(k, [...(dono.get(k) ?? []), `${d.genero}/${ano}`]);
    }
  }
  linhas.push({ estilo: d.genero, origem: d.origem, anos: anos.length, cheios, musicas: total, do_catalogo: reus });
}

console.table(linhas);
const repetidas = [...dono.entries()].filter(([, v]) => v.length > 1);
console.log(`\nMúsicas em mais de um estilo: ${repetidas.length}`);
for (const [k, v] of repetidas) console.log(`  ${k}  ->  ${v.join(", ")}`);
console.log(`\nProblemas: ${erros.length}`);
for (const e of erros) console.log("  " + e);
