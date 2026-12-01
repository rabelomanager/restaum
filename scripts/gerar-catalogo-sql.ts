// Gera supabase/migrations/0006_catalogo_dados.sql com os módulos ativos e as músicas de cada um.
// Usa o mesmo catálogo do site (src/lib/catalogo.ts), então os ids e os grupos de estilo batem.
// Rode sempre que mudar src/data:  npm run catalogo:sql
import { writeFileSync } from "node:fs";
import { catalogoCompleto, MODULOS } from "../src/lib/catalogo";

const q = (s: string | number) => `'${String(s).replace(/'/g, "''")}'`;
const blocos = catalogoCompleto();

const modulos = blocos.map(({ modulo }) => `(${q(modulo.slug)}, ${q(modulo.origem)})`);
const musicas = blocos.flatMap(({ modulo, musicas }) => musicas.map((m) => `(${q(modulo.slug)}, ${q(m.id)}, ${m.ano})`));

const sql = `-- Gerado por scripts/gerar-catalogo-sql.ts. Não edite à mão.
-- Módulos ativos e as músicas válidas de cada um (o voto só é aceito para músicas do módulo).
begin;
delete from privado.catalogo_modulo;
delete from privado.modulos;
insert into privado.modulos (slug, origem) values
${modulos.join(",\n")};
insert into privado.catalogo_modulo (modulo, musica_id, ano) values
${musicas.join(",\n")};
commit;
`;
writeFileSync("supabase/migrations/0006_catalogo_dados.sql", sql);

console.table(
  MODULOS.map((m) => ({ modulo: m.slug, tipo: m.tipo, anos: m.totalAnos, musicas: m.totalMusicas, ativo: m.ativo })),
);
console.log(`${blocos.length} módulos ativos, ${musicas.length} linhas gravadas em supabase/migrations/0006_catalogo_dados.sql`);
