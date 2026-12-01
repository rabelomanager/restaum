// Garante que cada música esteja num estilo só: remove a música dos outros arquivos de estilo.
// Rode depois de mexer em src/data/estilos:  node scripts/estilo-unico.mjs
// Músicas em mais de um estilo sem decisão aqui são listadas para você decidir.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const chave = (t, a) => `${slug(t)}|${slug(a)}`;

// música -> estilo onde ela fica
const DONO = {
  "take-me-home-country-roads|john-denver": "country",
  "annie-s-song|john-denver": "folk",
  "thank-god-i-m-a-country-boy|john-denver": "country",
  "margaritaville|jimmy-buffett": "country",
  "blue-bayou|linda-ronstadt": "country",
  "queen-of-hearts|juice-newton": "country",
  "something-in-the-orange|zach-bryan": "country",
  "i-remember-everything|zach-bryan-feat-kacey-musgraves": "country",
  "pink-skies|zach-bryan": "country",
  "miles-on-it|marshmello-kane-brown": "country",
  "gimme-gimme-gimme-a-man-after-midnight|abba": "disco",
  "heart-of-glass|blondie": "disco",
  "boogie-wonderland|earth-wind-fire-with-the-emotions": "disco",
  "groove-is-in-the-heart|deee-lite": "eletronica",
  "slow|kylie-minogue": "eletronica",
  "dragostea-din-tei|o-zone": "eletronica",
  "rain-on-me|lady-gaga-ariana-grande": "eletronica",
  "savage-love-laxed-siren-beat|jawsh-685-jason-derulo": "pop",
  "cold-heart-pnau-remix|elton-john-dua-lipa": "eletronica",
  "you-ve-got-a-friend|james-taylor": "folk",
  "at-seventeen|janis-ian": "folk",
  "handy-man|james-taylor": "folk",
  "bright-eyes|art-garfunkel": "folk",
  "come-on-eileen|dexys-midnight-runners": "pop",
  "orinoco-flow|enya": "pop",
  "bubbly|colbie-caillat": "pop",
  "cardigan|taylor-swift": "folk",
  "brightside|the-lumineers": "folk",
  "stargazing|myles-smith": "pop",
  "sailor-song|gigi-perez": "pop",
  "voce-partiu-meu-coracao|nego-do-borel-anitta-wesley-safadao": "funk",
  "doo-wop-that-thing|lauryn-hill": "hip-hop",
  "carimbador-maluco|raul-seixas": "infantil",
  "brincar-de-viver|maria-bethania": "mpb",
  "hero|enrique-iglesias": "pop",
  "smoke-on-the-water|deep-purple": "rock",
  "goodbye-yellow-brick-road|elton-john": "rock",
  "baker-street|gerry-rafferty": "rock",
  "what-a-fool-believes|the-doobie-brothers": "pop",
  "uptown-girl|billy-joel": "pop",
  "ghostbusters|ray-parker-jr": "pop",
  "broken-wings|mr-mister": "rock",
  "the-way-it-is|bruce-hornsby-the-range": "pop",
  "hey-soul-sister|train": "pop",
  "stay-with-me|sam-smith": "pop",
  "can-t-feel-my-face|the-weeknd": "pop",
  "blinding-lights|the-weeknd": "pop",
  "die-with-a-smile|lady-gaga-bruno-mars": "pop",
  "legalize-ja|planet-hemp": "rap-br",
  "i-shot-the-sheriff|eric-clapton": "rock",
  "just-the-two-of-us|grover-washington-jr-feat-bill-withers": "soul-funk",
  "being-with-you|smokey-robinson": "rnb",
  "never-too-much|luther-vandross": "rnb",
  "that-girl|stevie-wonder": "soul-funk",
  "forget-me-nots|patrice-rushen": "rnb",
  "do-i-do|stevie-wonder": "soul-funk",
  "jump-to-it|aretha-franklin": "soul-funk",
};

const pasta = "src/data/estilos";
const arquivos = readdirSync(pasta).filter((f) => f.endsWith(".json"));
const dados = Object.fromEntries(arquivos.map((f) => [f, JSON.parse(readFileSync(`${pasta}/${f}`, "utf8"))]));

// onde cada música aparece
const ondeEsta = new Map();
for (const [f, d] of Object.entries(dados))
  for (const [ano, { songs }] of Object.entries(d.anos))
    for (const s of songs) {
      const k = chave(s.title, s.artist);
      ondeEsta.set(k, [...(ondeEsta.get(k) ?? []), `${d.genero}/${ano}`]);
    }

const semDecisao = [];
let removidas = 0;
for (const [k, lugares] of ondeEsta) {
  if (lugares.length < 2) continue;
  const dono = DONO[k];
  if (!dono || !lugares.some((l) => l.startsWith(`${dono}/`))) {
    semDecisao.push(`${k} -> ${lugares.join(", ")}`);
    continue;
  }
  for (const d of Object.values(dados)) {
    if (d.genero === dono) continue;
    for (const ano of Object.keys(d.anos)) {
      const antes = d.anos[ano].songs.length;
      d.anos[ano].songs = d.anos[ano].songs.filter((s) => chave(s.title, s.artist) !== k);
      removidas += antes - d.anos[ano].songs.length;
    }
  }
}

// anos que ficaram com menos de 5 músicas saem do estilo
const anosRemovidos = [];
for (const d of Object.values(dados))
  for (const ano of Object.keys(d.anos))
    if (d.anos[ano].songs.length < 5) {
      anosRemovidos.push(`${d.genero}/${ano}`);
      delete d.anos[ano];
    }

for (const [f, d] of Object.entries(dados)) writeFileSync(`${pasta}/${f}`, JSON.stringify(d, null, 2) + "\n");
console.log(`Removidas ${removidas} repetições.`);
if (anosRemovidos.length) console.log(`Anos que ficaram com menos de 5 e saíram: ${anosRemovidos.join(", ")}`);
if (semDecisao.length) {
  console.log(`\nSem decisão (adicione em DONO):`);
  for (const s of semDecisao) console.log("  " + s);
  process.exitCode = 1;
}
