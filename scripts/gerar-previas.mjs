// Gera scripts/previas-apple.json: prévia de 30 s e capa da Apple (iTunes Search API) para cada
// música dos módulos principais. O link da Apple não expira, então o site toca direto dele.
// A API aceita cerca de 20 buscas por minuto, por isso vai devagar (~1 h para 1.120 músicas).
// Retoma de onde parou se for interrompido.  Uso: npm run previas:gerar
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(import.meta.dirname, "..");
const saida = path.join(raiz, "scripts", "previas-apple.json");
const INTERVALO_MS = 3300;

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
const normal = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const limpar = (s) =>
  s
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(feat\.?|featuring|ft\.?|part\.?|participação)\b.*$/i, " ")
    .replace(/["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const artistaPrincipal = (a) => limpar(a).split(/\s*(?:&|,| e | x | com )\s*/i)[0];

const musicas = [];
for (const [arquivo, origem] of [["internacional.json", "internacional"], ["brasil.json", "brasil"]]) {
  const j = JSON.parse(fs.readFileSync(path.join(raiz, "src/data", arquivo), "utf8"));
  for (const [ano, { songs }] of Object.entries(j))
    for (const s of songs)
      musicas.push({ id: `${ano}-${slug(s.title)}-${slug(s.artist).slice(0, 24)}`, titulo: s.title, artista: s.artist, origem });
}

const feitas = fs.existsSync(saida) ? JSON.parse(fs.readFileSync(saida, "utf8")) : {};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function buscar(termo, pais) {
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const url = `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${pais}&term=${encodeURIComponent(termo)}`;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (r.status === 403 || r.status === 429) {
        console.log(`  limite da Apple, esperando 60 s`);
        await espera(60000);
        continue;
      }
      if (!r.ok) return [];
      return (await r.json()).results ?? [];
    } catch {
      await espera(5000);
    }
  }
  return [];
}

/** Escolhe o resultado do mesmo artista e com o título parecido. */
function escolher(resultados, m) {
  const a = normal(artistaPrincipal(m.artista));
  const t = normal(limpar(m.titulo));
  const comPrevia = resultados.filter((x) => x.previewUrl);
  const doArtista = comPrevia.filter((x) => normal(x.artistName).includes(a) || a.includes(normal(x.artistName)));
  const mesmoTitulo = (x) => {
    const n = normal(limpar(x.trackName));
    return n === t || n.startsWith(t) || t.startsWith(n);
  };
  return doArtista.find(mesmoTitulo) ?? null;
}

let i = 0;
for (const m of musicas) {
  i++;
  if (feitas[m.id] !== undefined) continue;
  const termo = `${artistaPrincipal(m.artista)} ${limpar(m.titulo)}`;
  const paises = m.origem === "brasil" ? ["BR", "US"] : ["US", "BR"];
  let faixa = null;
  for (const pais of paises) {
    faixa = escolher(await buscar(termo, pais), m);
    await espera(INTERVALO_MS);
    if (faixa) break;
  }
  feitas[m.id] = faixa
    ? {
        previa: faixa.previewUrl,
        capa: faixa.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/600x600bb.") ?? null,
        link: faixa.trackViewUrl ?? null,
      }
    : null;
  if (!faixa) console.log(`[${i}/${musicas.length}] não achei: ${m.titulo} - ${m.artista}`);
  if (i % 25 === 0) {
    fs.writeFileSync(saida, JSON.stringify(feitas, null, 1));
    console.log(`... ${i}/${musicas.length}`);
  }
}
fs.writeFileSync(saida, JSON.stringify(feitas, null, 1));
const total = Object.values(feitas).filter(Boolean).length;
console.log(`FIM: ${total} de ${musicas.length} com prévia da Apple`);
