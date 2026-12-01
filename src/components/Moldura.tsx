import Link from "next/link";
import { MODULOS } from "@/lib/catalogo";
import { Icone } from "./Icone";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-full pr-2" aria-label="Resta Um, página inicial">
      <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-roxo text-white">
        <Icone nome="graphic_eq" tamanho={22} />
      </span>
      <span className="text-lg font-bold tracking-tight text-texto">
        Resta<span className="text-texto-3">Um</span>
      </span>
    </Link>
  );
}

/** Barra superior com a logo e os módulos (botões segmentados do M3). */
export function BarraTopo({ atual }: { atual: string }) {
  const principais = MODULOS.filter((m) => m.tipo === "principal" && m.ativo);
  return (
    <header className="sticky top-0 z-40 border-b border-contorno/60 bg-fundo/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav className="flex rounded-full border border-contorno-forte p-0.5" aria-label="Módulos">
          {principais.map((m) => {
            const ativo = m.slug === atual;
            return (
              <Link
                key={m.slug}
                href={`/${m.slug}`}
                aria-current={ativo ? "page" : undefined}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition sm:px-4 ${
                  ativo ? "bg-sup-3 text-texto" : "text-texto-2 hover:text-texto"
                }`}
              >
                {ativo && <Icone nome="check" tamanho={18} />}
                {m.nomeCurto}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** Cabeçalho simples das telas internas (voltar + título). */
export function CabecalhoTela({ voltar, titulo, subtitulo }: { voltar: string; titulo: string; subtitulo?: string }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 pt-4">
      <Link href={voltar} className="botao-icone -ml-2" aria-label="Voltar">
        <Icone nome="arrow_back" />
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{titulo}</h1>
        {subtitulo && <p className="text-sm text-texto-2">{subtitulo}</p>}
      </div>
    </div>
  );
}
