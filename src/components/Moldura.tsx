import Link from "next/link";
import { MODULOS } from "@/lib/catalogo";
import { Icone } from "./Icone";
import { LinkModo } from "./TrocaModo";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-full pr-2" aria-label="Resta Um, página inicial">
      <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-roxo text-white">
        <Icone nome="graphic_eq" tamanho={22} />
      </span>
      <span className="hidden text-lg font-bold tracking-tight text-texto min-[400px]:inline">
        Resta<span className="text-texto-3">Um</span>
      </span>
    </Link>
  );
}

/** Barra superior com a logo e os módulos (botões segmentados do M3). */
export function BarraTopo({ origem }: { origem: "internacional" | "brasil" }) {
  const principais = MODULOS.filter((m) => m.tipo === "principal" && m.ativo);
  return (
    <header className="sticky top-0 z-40 border-b border-contorno/60 bg-fundo/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
        <Link
          href={`/${principais.find((m) => m.origem === origem)?.slug ?? "internacionais"}/rankings`}
          className="botao-icone"
          aria-label="Rankings"
          title="Rankings"
        >
          <Icone nome="leaderboard" />
        </Link>
        <nav className="flex rounded-full border border-contorno-forte p-0.5" aria-label="Módulos">
          {principais.map((m) => {
            const ativo = m.origem === origem;
            return (
              <LinkModo
                key={m.slug}
                href={`/${m.slug}`}
                nome={m.nomeCurto}
                ativo={ativo}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition sm:px-4 ${
                  ativo ? "bg-sup-3 text-texto" : "text-texto-2 hover:text-texto"
                }`}
              >
                {ativo && <Icone nome="check" tamanho={18} className="hidden sm:inline-block" />}
                {m.nomeCurto}
              </LinkModo>
            );
          })}
        </nav>
        </div>
      </div>
    </header>
  );
}
