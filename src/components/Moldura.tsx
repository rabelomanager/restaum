import Link from "next/link";
import { MODULOS } from "@/lib/catalogo";

export function Discos() {
  return (
    <>
      <div className="disco" style={{ width: 480, height: 480, left: -200, top: 40 }} aria-hidden />
      <div
        className="disco"
        style={{ width: 460, height: 460, right: -180, top: 270, ["--cor-rotulo" as string]: "#6b2424" }}
        aria-hidden
      />
    </>
  );
}

/** Abas dos módulos no topo (Internacionais / Brasileiras / estilos em breve). */
export function AbasModulos({ atual }: { atual: string }) {
  const principais = MODULOS.filter((m) => m.tipo === "principal" && m.ativo);
  const estilos = MODULOS.filter((m) => m.tipo === "estilo");
  return (
    <div className="relative z-10 flex flex-col items-center gap-3 px-4 pt-5">
      <nav className="flex rounded-full border border-white/25 bg-black/40 p-1" aria-label="Módulos">
        {principais.map((m) => (
          <Link
            key={m.slug}
            href={`/${m.slug}`}
            className={`rounded-full px-5 pb-1.5 pt-2 text-xl leading-none transition ${
              m.slug === atual ? "bg-ouro text-black" : "text-texto hover:text-ouro"
            }`}
          >
            {m.nomeCurto}
          </Link>
        ))}
      </nav>
      <div className="flex max-w-xl flex-wrap justify-center gap-1.5" aria-label="Módulos por estilo">
        {estilos.map((m) =>
          m.ativo ? (
            <Link key={m.slug} href={`/${m.slug}`} className="rounded border border-ouro/60 px-2 pb-0.5 pt-1 text-sm text-ouro">
              {m.nomeCurto}
            </Link>
          ) : (
            <span
              key={m.slug}
              title="Em breve"
              className="cursor-default rounded border border-white/10 px-2 pb-0.5 pt-1 text-sm text-white/35"
            >
              {m.nomeCurto} · em breve
            </span>
          ),
        )}
      </div>
    </div>
  );
}

export function BotaoFechar({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Fechar"
      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 text-2xl text-texto hover:border-ouro hover:text-ouro"
    >
      ✕
    </Link>
  );
}
