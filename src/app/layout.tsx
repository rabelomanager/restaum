import type { Metadata, Viewport } from "next";
import { Roboto_Flex } from "next/font/google";
import Link from "next/link";
import { PlayerBar } from "@/components/PlayerBar";
import { Subwoofers } from "@/components/Subwoofers";
import { Transicao } from "@/components/Transicao";
import { PrateleiraLateral } from "@/components/Indicacoes";
import { AVISO_ASSOCIADO } from "@/lib/amazon";
import "./globals.css";

const roboto = Roboto_Flex({ variable: "--font-roboto-flex", subsets: ["latin", "latin-ext"] });

// Material Symbols Rounded: só os ícones usados (em ordem alfabética, como a API exige).
const ICONES = [
  "album", "arrow_back", "arrow_forward", "bolt", "calendar_month", "check", "check_circle", "chevron_left",
  "chevron_right", "close", "content_copy", "emoji_events", "expand_less", "expand_more", "graphic_eq",
  "leaderboard", "library_music", "music_note", "open_in_new", "pause", "play_arrow", "queue_music",
  "restart_alt", "share", "skip_next", "smart_display", "swords", "download", "headphones", "speaker", "shopping_bag", "hourglass_top",
].sort();
const URL_ICONES =
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,300..600,0..1,0&display=block&icon_names=" +
  ICONES.join(",");

// Endereço oficial (usado nas prévias de link do WhatsApp, Instagram etc.)
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://resta1.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Resta Um | Músicas",
  description: "Escolha uma música por ano entre as mais tocadas, nacionais e gringas, e veja qual delas fica até o fim.",
  openGraph: { siteName: "Resta Um", locale: "pt_BR", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#111014" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${roboto.variable} h-full`}>
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={URL_ICONES} />
      </head>
      <body className="flex min-h-full flex-col">
        <Subwoofers />
        <div className="relative z-10 flex flex-1 flex-col">{children}</div>
        <footer className="relative z-10 -mt-24 pb-28 pt-4 text-center text-xs text-texto-3">
          Site por <span className="font-semibold text-texto-2">Mr Zazz</span>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          <Link href="/privacidade" className="underline-offset-2 hover:text-texto hover:underline">
            Privacidade
          </Link>
          <span className="mt-1 block px-4 text-[11px]">{AVISO_ASSOCIADO}</span>
        </footer>
        <PrateleiraLateral />
        <PlayerBar />
        <Transicao />
      </body>
    </html>
  );
}
