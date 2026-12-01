// Imagem da prévia de link (WhatsApp, Instagram, X...). Gerada no build.
import { ImageResponse } from "next/og";
import { Arte, fontesDaArte, TAMANHOS } from "@/lib/arte";

export const alt = "Resta Um: 10 músicas por ano, você salva só uma";
export const size = TAMANHOS.link;
export const contentType = "image/png";

export default function ImagemDeLink() {
  const endereco = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://resta1.vercel.app").host;
  return new ImageResponse(<Arte formato="link" endereco={endereco} />, { ...size, fonts: fontesDaArte() });
}
