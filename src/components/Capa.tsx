"use client";

import type { Musica } from "@/lib/catalogo";
import { alternarPrevia, useFaixa, useTocando } from "@/lib/faixa";

/** Capa do álbum (via Deezer) com botão de prévia de 30s. */
export function Capa({ musica, tamanho = "md", comPlay = true }: { musica: Musica; tamanho?: "sm" | "md" | "lg"; comPlay?: boolean }) {
  const faixa = useFaixa(musica);
  const tocando = useTocando() === musica.id;
  const dim = tamanho === "sm" ? "h-12 w-12" : tamanho === "lg" ? "w-full max-w-[300px] aspect-square" : "w-full aspect-square";

  return (
    <div className={`relative overflow-hidden rounded bg-neutral-900 ${dim}`}>
      {faixa?.capa ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={faixa.capa} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 p-2 text-center text-xs text-white/40">
          {faixa ? musica.titulo : "…"}
        </div>
      )}
      {comPlay && faixa?.previa && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            alternarPrevia(musica.id, faixa.previa!);
          }}
          aria-label={tocando ? `Pausar ${musica.titulo}` : `Ouvir prévia de ${musica.titulo}`}
          className={`absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-ouro bg-black/70 text-ouro transition hover:scale-105 ${
            tocando ? "animate-pulse" : ""
          }`}
        >
          {tocando ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.5" height="12" /><rect x="9.5" y="2" width="3.5" height="12" /></svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 2.5v11l9-5.5z" strokeLinejoin="round" /></svg>
          )}
        </button>
      )}
    </div>
  );
}
