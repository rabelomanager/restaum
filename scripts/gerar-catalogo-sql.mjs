// Gera supabase/migrations/0003_catalogo_dados.sql com todas as músicas válidas.
// Rode sempre que mudar src/data/*.json:  node scripts/gerar-catalogo-sql.mjs
// O id precisa ser idêntico ao de criarMusica() em src/lib/catalogo.ts.
import { readFileSync, writeFileSync } from "node:fs";

function slugify(s) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

const id = (ano, titulo, artista) => `${ano}-${slugify(titulo)}-${slugify(artista).slice(0, 24)}`;
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const linhas = [];
const vistos = new Set();
for (const [arquivo, origem] of [
  ["src/data/internacional.json", "internacional"],
  ["src/data/brasil.json", "brasil"],
]) {
  const dados = JSON.parse(readFileSync(arquivo, "utf8"));
  for (const [ano, { songs }] of Object.entries(dados))
    for (const s of songs) {
      const mid = id(Number(ano), s.title, s.artist);
      if (vistos.has(mid)) throw new Error(`id repetido: ${mid}`);
      vistos.add(mid);
      linhas.push(`(${q(mid)}, ${Number(ano)}, ${q(origem)})`);
    }
}

const sql = `-- Gerado por scripts/gerar-catalogo-sql.mjs. Não edite à mão.
-- Recria a lista de músicas válidas (votos de músicas que saíram do catálogo continuam guardados,
-- mas novos votos só são aceitos para músicas desta lista).
begin;
delete from privado.catalogo;
insert into privado.catalogo (musica_id, ano, origem) values
${linhas.join(",\n")};
commit;
`;
writeFileSync("supabase/migrations/0003_catalogo_dados.sql", sql);
console.log(`${linhas.length} músicas gravadas em supabase/migrations/0003_catalogo_dados.sql`);
