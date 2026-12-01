// Gera as artes de divulgação em divulgacao/: post (1080x1350), story (1080x1920) e a imagem
// de link (1200x630). Uso: npm run divulgacao  (endereço: DIVULGACAO_URL, padrão resta1.vercel.app)
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { Arte, fontesDaArte, TAMANHOS, type Formato } from "../src/lib/arte";

const endereco = process.env.DIVULGACAO_URL ?? "resta1.vercel.app";
const pasta = path.join(process.cwd(), "divulgacao");

async function main() {
  fs.mkdirSync(pasta, { recursive: true });
  for (const formato of ["post", "story", "link"] as Formato[]) {
    const { width, height } = TAMANHOS[formato];
    const imagem = new ImageResponse(<Arte formato={formato} endereco={endereco} />, {
      width,
      height,
      fonts: fontesDaArte(),
    });
    const arquivo = path.join(pasta, `resta-um-${formato}-${width}x${height}.png`);
    fs.writeFileSync(arquivo, Buffer.from(await imagem.arrayBuffer()));
    console.log(arquivo);
  }
}

void main();
