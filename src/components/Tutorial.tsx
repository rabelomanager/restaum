"use client";

import { useEffect, useRef } from "react";
import { Icone } from "./Icone";

const CHAVE = "restaum:tutorial-visto";

/** O tutorial aparece só no primeiro jogo deste aparelho. */
export function tutorialJaVisto(): boolean {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return true;
  }
}

function marcarVisto() {
  try {
    localStorage.setItem(CHAVE, "1");
  } catch {
    /* modo privado */
  }
}

const PASSOS: { icone: string; titulo: string; texto: string }[] = [
  { icone: "music_note", titulo: "10 músicas por ano", texto: "Cada ano traz 10 sucessos lançados naquele ano." },
  { icone: "graphic_eq", titulo: "Uma de cada vez", texto: "Elas aparecem uma por vez, tocando um trecho de 10 segundos." },
  { icone: "check_circle", titulo: "Salve só uma", texto: "Escolha a sua favorita do ano. As outras ficam pelo caminho." },
  { icone: "swords", titulo: "Resta uma", texto: "No fim, as que você salvou se enfrentam no mata-mata até sobrar a campeã." },
];

/**
 * `aoFechar`: "Entendi" (marca como visto e começa o jogo).
 * `aoCancelar`: X ou Esc (volta sem começar; o tutorial aparece de novo na próxima vez).
 */
export function Tutorial({ aoFechar, aoCancelar }: { aoFechar: () => void; aoCancelar: () => void }) {
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    botao.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoCancelar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fechar() {
    marcarVisto();
    aoFechar();
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-tutorial"
    >
      <div className="aparecer relative w-full max-w-md rounded-[28px] border border-contorno bg-sup-1 p-5 shadow-[0_20px_60px_rgb(0_0_0/0.6)] sm:p-6">
        <button type="button" onClick={aoCancelar} className="botao-icone absolute right-3 top-3" aria-label="Fechar">
          <Icone nome="close" />
        </button>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-eletrico">Como jogar</p>
        <h2 id="titulo-tutorial" className="mt-1 text-2xl font-bold">
          Só uma música sobrevive
        </h2>
        <ol className="mt-5 flex flex-col gap-4">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-roxo/20 text-eletrico">
                <Icone nome={p.icone} tamanho={22} />
              </span>
              <span>
                <span className="block font-semibold">
                  {i + 1}. {p.titulo}
                </span>
                <span className="block text-sm text-texto-2">{p.texto}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex items-start gap-2 rounded-2xl bg-sup-2 px-3 py-2.5 text-sm text-texto-2">
          <Icone nome="bolt" tamanho={18} className="mt-0.5 text-eletrico" />
          Com pressa? Ligue o modo rápido no topo da tela para ver as 10 de uma vez, sem tocar.
        </p>
        <button ref={botao} type="button" onClick={fechar} className="botao botao-cheio mt-5 w-full">
          Entendi, bora jogar <Icone nome="arrow_forward" tamanho={20} />
        </button>
      </div>
    </div>
  );
}
