"use client";

import type { Musica } from "@/lib/catalogo";
import { alternarPrevia, useFaixa, usePlayer } from "@/lib/faixa";
import { Icone } from "./Icone";

/** Capa do álbum (via Deezer) com botão de prévia que alimenta o player fixo. */
export function Capa({
  musica,
  tamanho = "md",
  comPlay = true,
  className = "",
}: {
  musica: Musica;
  tamanho?: "sm" | "md" | "lg";
  comPlay?: boolean;
  className?: string;
}) {
  const faixa = useFaixa(musica);
  const player = usePlayer();
  const atual = player.musica?.id === musica.id;
  const tocando = atual && player.tocando;
  const dim = tamanho === "sm" ? "h-12 w-12 rounded-[10px]" : "w-full aspect-square rounded-[12px]";

  return (
    <div className={`group/capa relative shrink-0 overflow-hidden bg-sup-3 ${dim} ${className}`}>
      {faixa?.capa ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={faixa.capa} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <div className={`flex h-full w-full items-center justify-center ${faixa ? "" : "animate-pulse"}`}>
          <Icone nome="album" tamanho={tamanho === "sm" ? 20 : 40} className="text-texto-3/60" />
        </div>
      )}
      {comPlay && faixa?.previa && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            alternarPrevia(musica, faixa);
          }}
          aria-label={tocando ? `Pausar ${musica.titulo}` : `Ouvir prévia de ${musica.titulo}`}
          className={`play absolute bottom-2.5 right-2.5 h-11 w-11 transition-[opacity,transform,background-color] sm:h-12 sm:w-12 ${
            atual
              ? "opacity-100"
              : "play-vidro opacity-100 sm:translate-y-1 sm:opacity-0 sm:group-hover/capa:translate-y-0 sm:group-hover/capa:opacity-100 sm:focus-visible:opacity-100"
          }`}
        >
          <Icone nome={tocando ? "pause" : "play_arrow"} cheio tamanho={28} />
        </button>
      )}
      {tocando && (
        <span className="eq absolute left-2.5 top-2.5 flex h-6 items-end rounded-full bg-black/60 px-2 py-1" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
