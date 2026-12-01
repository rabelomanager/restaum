"use client";

// Indicações da Amazon (links de associado), em quatro formatos:
// LevePraCasa (vinil/CD do artista), Prateleira (produtos de som), CartaoIndicacao (pausa entre anos)
// e o botão "Comprar o disco" do player (em PlayerBar).
import { usePathname } from "next/navigation";
import { ATRIBUTOS_LINK, artistaDaLoja, linkCd, linkProduto, linkVinil, PRODUTOS, type Produto } from "@/lib/amazon";
import type { Musica } from "@/lib/tipos";
import { Icone } from "./Icone";

function Rotulo({ className = "" }: { className?: string }) {
  return <span className={`text-[11px] text-texto-3 ${className}`}>Indicação · link de associado Amazon</span>;
}

/** "Leve essa música pra casa": vinil e CD do artista, na tela de resultado e na campeã. */
export function LevePraCasa({ musica, titulo = "Leve essa música pra casa" }: { musica: Musica; titulo?: string }) {
  const artista = artistaDaLoja(musica.artista);
  return (
    <div className="rounded-2xl border border-roxo/40 bg-roxo/10 p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#e2ccff]">
        <Icone nome="album" tamanho={18} /> {titulo}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={linkVinil(musica.artista)} {...ATRIBUTOS_LINK} className="chip h-8 text-[13px]">
          {artista} em vinil <Icone nome="open_in_new" tamanho={14} />
        </a>
        <a href={linkCd(musica.artista)} {...ATRIBUTOS_LINK} className="chip h-8 text-[13px]">
          em CD <Icone nome="open_in_new" tamanho={14} />
        </a>
      </div>
      <Rotulo className="mt-2 block" />
    </div>
  );
}

function ItemProduto({ p, compacto }: { p: Produto; compacto?: boolean }) {
  return (
    <a
      href={linkProduto(p.asin)}
      {...ATRIBUTOS_LINK}
      className="group flex min-w-0 items-center gap-3 rounded-xl p-1.5 transition hover:bg-sup-2"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-sup-3 text-texto-2 group-hover:text-eletrico">
        <Icone nome={p.icone} tamanho={22} />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 block text-[13px] font-medium leading-snug">{p.nome}</span>
        {!compacto && <span className="block truncate text-[12px] text-texto-3">{p.descricao}</span>}
        <span className="block text-[12px] text-eletrico">Ver na Amazon</span>
      </span>
    </a>
  );
}

/** Prateleira "Monte seu som". `lateral`: fixa na margem esquerda das telas bem largas. */
export function Prateleira({ variante }: { variante: "lateral" | "bloco" }) {
  const itens = variante === "lateral" ? PRODUTOS.slice(0, 3) : PRODUTOS.slice(0, 4);
  return (
    <aside className={variante === "bloco" ? "cartao min-w-0 p-4" : "cartao w-[210px] overflow-hidden p-3"} aria-label="Indicações de equipamentos de som">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Icone nome="speaker" tamanho={18} className="text-eletrico" /> Monte seu som
      </p>
      <div className={`mt-2 grid grid-cols-1 gap-1 ${variante === "bloco" ? "sm:grid-cols-2" : ""}`}>
        {itens.map((p) => (
          <ItemProduto key={p.asin} p={p} compacto={variante === "lateral"} />
        ))}
      </div>
      <Rotulo className="mt-2 block px-1.5" />
    </aside>
  );
}

/** Prateleira lateral do site: só em telas bem largas, onde sobra margem ao lado do conteúdo. */
export function PrateleiraLateral() {
  const caminho = usePathname();
  // fora das páginas de jogo (inicial e privacidade) não aparece
  if (caminho === "/" || caminho === "/privacidade") return null;
  return (
    <div className="pointer-events-none fixed left-4 top-28 z-20 hidden min-[1640px]:block">
      <div className="pointer-events-auto">
        <Prateleira variante="lateral" />
      </div>
    </div>
  );
}

/** Indicação da pausa entre anos: alterna o vinil da música salva e um produto da prateleira. */
export function CartaoIndicacao({ salva, vez }: { salva: Musica | null; vez: number }) {
  if (salva && vez % 2 === 0) {
    return (
      <a
        href={linkVinil(salva.artista)}
        {...ATRIBUTOS_LINK}
        className="flex w-full max-w-sm items-center gap-4 rounded-2xl border border-contorno bg-sup-1 p-4 text-left transition hover:bg-sup-2"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-roxo/20 text-eletrico">
          <Icone nome="album" tamanho={30} />
        </span>
        <span className="min-w-0">
          <span className="block text-xs text-texto-3">Você salvou {salva.titulo}</span>
          <span className="block font-semibold">{artistaDaLoja(salva.artista)} em vinil</span>
          <span className="block text-sm text-eletrico">Ver na Amazon</span>
        </span>
      </a>
    );
  }
  const p = PRODUTOS[vez % PRODUTOS.length];
  return (
    <a
      href={linkProduto(p.asin)}
      {...ATRIBUTOS_LINK}
      className="flex w-full max-w-sm items-center gap-4 rounded-2xl border border-contorno bg-sup-1 p-4 text-left transition hover:bg-sup-2"
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sup-3 text-eletrico">
        <Icone nome={p.icone} tamanho={30} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-texto-3">Monte seu som</span>
        <span className="block font-semibold">{p.nome}</span>
        <span className="block text-sm text-texto-2">{p.descricao}</span>
        <span className="block text-sm text-eletrico">Ver na Amazon</span>
      </span>
    </a>
  );
}

export { Rotulo as RotuloIndicacao };
