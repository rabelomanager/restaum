// Gera supabase/migrations/0009_previas_dados.sql a partir de scripts/previas-apple.json
// (resultado de npm run previas:gerar). Rode o SQL no editor do Supabase depois da 0008.
// Uso: npm run previas:sql
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(import.meta.dirname, "..");
const previas = JSON.parse(fs.readFileSync(path.join(raiz, "scripts", "previas-apple.json"), "utf8"));

const PREVIA = /^https:\/\/audio-ssl\.itunes\.apple\.com\/[^'\s]+$/;
const CAPA = /^https:\/\/[a-z0-9-]+\.mzstatic\.com\/[^'\s]+$/;
const LINK = /^https:\/\/music\.apple\.com\/[^'\s]+$/;
const texto = (v, re) => (v && re.test(v) ? `'${v}'` : "null");

const linhas = Object.entries(previas)
  .filter(([id, p]) => p && PREVIA.test(p.previa) && /^[a-z0-9-]+$/.test(id))
  .map(([id, p]) => `  ('${id}', ${texto(p.previa, PREVIA)}, ${texto(p.capa, CAPA)}, ${texto(p.link, LINK)})`);

const sql = `-- Resta Um: prévias da Apple de ${linhas.length} músicas (gerado por scripts/previas-sql.mjs).
-- Só grava músicas que estão no catálogo do banco.
insert into privado.previas (musica_id, previa, capa, link)
select v.musica_id, v.previa, v.capa, v.link
from (values
${linhas.join(",\n")}
) as v (musica_id, previa, capa, link)
where exists (select 1 from privado.catalogo_modulo c where c.musica_id = v.musica_id)
on conflict (musica_id) do update
  set previa = excluded.previa, capa = excluded.capa, link = excluded.link, verificado_em = now();

select count(*) as previas_guardadas from privado.previas;
`;
fs.writeFileSync(path.join(raiz, "supabase", "migrations", "0009_previas_dados.sql"), sql);
console.log(`${linhas.length} prévias no SQL`);
