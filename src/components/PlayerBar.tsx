"use client";

import { alternarPrevia, buscarPrevia, capaNoTamanho, fecharPlayer, irParaProxima, usePlayer } from "@/lib/faixa";
import { ATRIBUTOS_LINK, artistaDaLoja, linkVinil } from "@/lib/amazon";
import { nomeGenero } from "@/lib/generos";
import { Icone } from "./Icone";

function tempo(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/**
 * Player fixo da prévia. O fundo é tingido de leve com a cor dominante da capa
 * (Material dynamic color); play e progresso continuam no roxo da marca.
 */
export function PlayerBar() {
  const { musica, faixa, tocando, progresso, duracao, cor, temProxima } = usePlayer();
  if (!musica || !faixa) return null;

  const fundo = cor
    ? `linear-gradient(90deg, ${cor.fundo} 0%, color-mix(in srgb, ${cor.fundo} 45%, var(--sup-1)) 55%, var(--sup-1) 100%)`
    : "var(--sup-1)";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-2 pb-2 sm:px-4 sm:pb-4">
      <div
        role="region"
        aria-label="Player de prévia"
        className="pointer-events-auto mx-auto flex max-w-4xl items-center gap-2.5 rounded-[20px] border p-2 pr-1.5 sm:pr-3 shadow-[0_12px_40px_rgb(0_0_0/0.55)] transition-[background,border-color] duration-700 sm:gap-4"
        style={{ background: fundo, borderColor: cor?.borda ?? "var(--contorno)" }}
      >
        {faixa.capa ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={capaNoTamanho(faixa.capa, 120)} alt="" className="h-12 w-12 shrink-0 rounded-[10px] object-cover sm:h-14 sm:w-14" />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-sup-3 sm:h-14 sm:w-14">
            <Icone nome="music_note" className="text-texto-3" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <p className="truncate text-[15px] font-semibold text-texto">{musica.titulo}</p>
            <span className="hidden shrink-0 text-xs text-texto-3 sm:inline">{musica.ano}</span>
          </div>
          <p className="truncate text-[13px] text-texto-2">
            {musica.artista} <span className="hidden text-texto-3 sm:inline">· {nomeGenero(musica.genero)}</span>
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="hidden w-8 text-[11px] tabular-nums text-texto-3 sm:inline">{tempo(progresso * duracao)}</span>
            <button
              type="button"
              className="progresso flex-1 cursor-pointer"
              aria-label="Posição da prévia"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                buscarPrevia((e.clientX - r.left) / r.width);
              }}
            >
              <span style={{ width: `${progresso * 100}%` }} />
            </button>
            <span className="hidden w-8 text-right text-[11px] tabular-nums text-texto-3 sm:inline">{tempo(duracao)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => alternarPrevia(musica, faixa)}
          className="play h-11 w-11 shrink-0"
          aria-label={tocando ? "Pausar" : "Tocar"}
        >
          <Icone nome={tocando ? "pause" : "play_arrow"} cheio tamanho={26} />
        </button>
        {temProxima && (
          <button type="button" onClick={irParaProxima} className="botao-icone" aria-label="Próxima prévia" title="Próxima prévia">
            <Icone nome="skip_next" cheio tamanho={24} />
          </button>
        )}
        <a
          href={linkVinil(musica.artista)}
          {...ATRIBUTOS_LINK}
          className="botao-icone"
          aria-label={`Comprar o disco de ${artistaDaLoja(musica.artista)} na Amazon (indicação)`}
          title="Comprar o disco na Amazon (indicação, link de associado)"
        >
          <Icone nome="shopping_bag" tamanho={20} />
        </a>
        {faixa.link && (
          <a
            href={faixa.link}
            target="_blank"
            rel="noopener noreferrer"
            className="botao-icone hidden sm:inline-flex"
            aria-label="Ouvir a música completa"
            title="Ouvir a música completa"
          >
            <Icone nome="open_in_new" tamanho={20} />
          </a>
        )}
        <button type="button" onClick={fecharPlayer} className="botao-icone" aria-label="Fechar player">
          <Icone nome="close" tamanho={20} />
        </button>
      </div>
    </div>
  );
}
