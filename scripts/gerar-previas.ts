// Gera scripts/previas-apple.json: prévia de 30 s e capa da Apple (iTunes Search API) para cada
// música dos módulos ativos. O link da Apple não expira, então o site toca direto dele.
// Usa a mesma escolha do site (src/lib/previas.ts): mesmo artista e título com nota boa,
// sem "parte 2", remix, ao vivo etc. Guarda também o nome da faixa escolhida, para conferência.
// A API aceita cerca de 20 buscas por minuto, por isso vai devagar (~1 h para 1.120 músicas).
// Retoma de onde parou se for interrompido.  Uso: npm run previas:gerar
import fs from "node:fs";
import path from "node:path";
import { catalogoCompleto } from "../src/lib/catalogo";
import { FalhaBusca, procurarNaApple } from "../src/lib/previas";
import type { Musica } from "../src/lib/tipos";

type Registro = {
  previa: string;
  capa: string | null;
  link: string | null;
  nome: string | null;
} | null;

const saida = path.join(process.cwd(), "scripts", "previas-apple.json");
const INTERVALO_MS = 3300;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

const musicas = new Map<string, Musica>();
for (const { musicas: lista } of catalogoCompleto())
  for (const m of lista) musicas.set(m.id, m);

const feitas: Record<string, Registro> = fs.existsSync(saida)
  ? JSON.parse(fs.readFileSync(saida, "utf8"))
  : {};

async function procurar(m: Musica, pais: "BR" | "US") {
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    try {
      return await procurarNaApple(m, true, pais);
    } catch (e) {
      if (e instanceof FalhaBusca) {
        console.log("  limite da Apple, esperando 60 s");
        await espera(60_000);
      } else await espera(5000);
    }
  }
  return null;
}

async function main() {
  let i = 0;
  for (const m of musicas.values()) {
    i++;
    if (feitas[m.id] !== undefined) continue;
    const paises: ("BR" | "US")[] =
      m.origem === "brasil" ? ["BR", "US"] : ["US", "BR"];
    let achada: Awaited<ReturnType<typeof procurar>> = null;
    for (const pais of paises) {
      achada = await procurar(m, pais);
      await espera(INTERVALO_MS);
      if (achada?.corpo.previa) break;
    }
    feitas[m.id] = achada?.corpo.previa
      ? {
          previa: achada.corpo.previa,
          capa: achada.corpo.capa,
          link: achada.corpo.link,
          nome: achada.nome,
        }
      : null;
    if (!feitas[m.id])
      console.log(
        `[${i}/${musicas.size}] não achei: ${m.titulo} - ${m.artista}`,
      );
    if (i % 25 === 0) {
      fs.writeFileSync(saida, JSON.stringify(feitas, null, 1));
      console.log(`... ${i}/${musicas.size}`);
    }
  }
  fs.writeFileSync(saida, JSON.stringify(feitas, null, 1));
  console.log(
    `FIM: ${Object.values(feitas).filter(Boolean).length} de ${musicas.size} com prévia da Apple`,
  );
}

void main();
