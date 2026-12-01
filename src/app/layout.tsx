import type { Metadata } from "next";
import { Bebas_Neue, Playfair_Display } from "next/font/google";
import "./globals.css";

const bebas = Bebas_Neue({ variable: "--font-bebas", weight: "400", subsets: ["latin", "latin-ext"] });
const playfair = Playfair_Display({ variable: "--font-playfair", weight: ["600", "800"], subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Resta Um — Músicas",
  description: "Uma música por ano. Só uma resta. Vote nas maiores músicas internacionais e brasileiras de cada ano.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${bebas.variable} ${playfair.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
