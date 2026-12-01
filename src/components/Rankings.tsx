"use client";

import { useEffect, useMemo, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import { nomeGenero } from "@/lib/generos";
import { modoOnline, totaisDoModulo, type Totais } from "@/lib/votos";
import { Capa } from "./Capa";
import { Icone } from "./Icone";
import { CabecalhoTela } from "./CabecalhoTela";

export function Rankings({ modulo, musicas }: { modulo: string; musicas: Musica[] }) {
  const porAno = useMemo(() => agruparPorAno(musicas), [musicas]);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  const [decada, setDecada] = useState<number | null>(null);

  useEffect(() => {
    totaisDoModulo(modulo).then(setTotais);
  }, [modulo]);

  const decadas = useMemo(() => {
    const d = new Map<number, Musica[]>();
    for (const [ano, lista] of porAno) {
      const dec = Math.floor(ano / 10) * 10;
      d.set(dec, [...(d.get(dec) ?? []), ...lista]);
    }
    return [...d.entries()];
  }, [porAno]);

  const v = (m: Musica) => totais?.[m.id] ?? 0;
  const anosVisiveis = [...porAno.entries()].filter(([ano]) => decada === null || Math.floor(ano / 10) * 10 === decada);

  return (
    <main className="flex flex-1 flex-col pb-32">
      <CabecalhoTela
        voltar={`/${modulo}`}
        titulo="Rankings"
        subtitulo={modoOnline ? "As músicas mais salvas pelo público" : "Modo local: mostrando só as suas escolhas neste aparelho"}
      />

      <div className="mx-auto w-full max-w-5xl px-4">
        <h2 className="mt-8 text-lg font-semibold">Líderes de cada década</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {decadas.map(([dec, lista]) => {
            const lider = [...lista].sort((a, b) => v(b) - v(a))[0];
            const temVoto = totais && v(lider) > 0;
            return (
              <li key={dec} className="cartao flex flex-col p-3">
                <p className="mb-2 text-sm font-semibold text-texto-2">Anos {String(dec).slice(2)}</p>
                {temVoto ? (
                  <>
                    <Capa musica={lider} />
                    <p className="mt-2 line-clamp-1 text-sm font-semibold">{lider.titulo}</p>
                    <p className="line-clamp-1 text-xs text-texto-3">
                      {lider.artista} · {v(lider)} voto(s)
                    </p>
                  </>
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-[12px] bg-sup-2 text-xs text-texto-3">
                    {totais ? "Sem votos" : "…"}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">Ano a ano</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por década">
            <button type="button" className="chip h-8" aria-pressed={decada === null} onClick={() => setDecada(null)}>
              Todas
            </button>
            {decadas.map(([dec]) => (
              <button key={dec} type="button" className="chip h-8" aria-pressed={decada === dec} onClick={() => setDecada(dec)}>
                {String(dec).slice(2)}s
              </button>
            ))}
          </div>
        </div>

        <ul className="cartao mt-3 divide-y divide-contorno/60 overflow-hidden">
          {anosVisiveis.map(([ano, lista]) => {
            const total = lista.reduce((s, m) => s + v(m), 0);
            const ord = [...lista].sort((a, b) => v(b) - v(a));
            const exp = aberto === ano;
            return (
              <li key={ano}>
                <button
                  type="button"
                  onClick={() => setAberto(exp ? null : ano)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-sup-2"
                  aria-expanded={exp}
                >
                  <span className="w-12 font-bold tabular-nums">{ano}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {total > 0 ? (
                      <>
                        {ord[0].titulo} <span className="text-texto-3">· {ord[0].artista}</span>
                      </>
                    ) : (
                      <span className="text-texto-3">Sem votos</span>
                    )}
                  </span>
                  <span className="text-xs text-texto-3 tabular-nums">{total} votos</span>
                  <Icone nome={exp ? "expand_less" : "expand_more"} tamanho={20} className="text-texto-3" />
                </button>
                {exp && (
                  <ol className="flex flex-col gap-1.5 px-4 pb-4">
                    {ord.map((m, i) => {
                      const pct = total ? Math.round((v(m) / total) * 1000) / 10 : 0;
                      return (
                        <li key={m.id} className="relative overflow-hidden rounded-[10px] bg-sup-2">
                          <span className={`absolute inset-y-0 left-0 ${i === 0 && pct > 0 ? "bg-roxo/40" : "bg-sup-3"}`} style={{ width: `${pct}%` }} />
                          <span className="relative flex items-center gap-2 px-3 py-2 text-[13px]">
                            <span className="w-5 text-texto-3 tabular-nums">{i + 1}</span>
                            <span className="min-w-0 flex-1 truncate">
                              {m.titulo} <span className="text-texto-3">· {m.artista} · {nomeGenero(m.genero)}</span>
                            </span>
                            <span className="font-semibold tabular-nums">{pct}%</span>
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
