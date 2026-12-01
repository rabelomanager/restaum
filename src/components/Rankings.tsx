"use client";

import { useEffect, useMemo, useState } from "react";
import { getModulo, musicasPorAno, type Musica } from "@/lib/catalogo";
import { nomeGenero } from "@/lib/generos";
import { modoOnline, totaisDoModulo, type Totais } from "@/lib/votos";
import { Capa } from "./Capa";
import { BotaoFechar, Discos } from "./Moldura";

export function Rankings({ modulo }: { modulo: string }) {
  const porAno = useMemo(() => musicasPorAno(getModulo(modulo)!), [modulo]);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);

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

  return (
    <main className="relative flex flex-1 flex-col items-center overflow-hidden px-4 pb-16">
      <Discos />
      <div className="relative z-10 flex w-full max-w-6xl justify-end pt-4">
        <BotaoFechar href={`/${modulo}`} />
      </div>
      <h1 className="titulo-ouro relative z-10 text-center text-[clamp(2.4rem,7vw,4.5rem)] font-extrabold leading-none">RANKINGS</h1>
      <p className="relative z-10 mt-2 text-center text-base text-texto/70">
        {modoOnline ? "Líderes de cada década pelo total de votos." : "Modo local: mostrando só as suas escolhas neste aparelho."}
      </p>

      {!totais ? (
        <p className="relative z-10 mt-8 text-texto/50">Carregando…</p>
      ) : (
        <>
          <ul className="relative z-10 mt-6 grid w-full max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {decadas.map(([dec, lista]) => {
              const lider = [...lista].sort((a, b) => v(b) - v(a))[0];
              return (
                <li key={dec} className="flex flex-col items-center gap-2 rounded-md border border-ouro/30 bg-black/50 p-3">
                  <h2 className="text-3xl text-ouro">{dec}s</h2>
                  {v(lider) > 0 ? (
                    <>
                      <Capa musica={lider} comPlay={false} />
                      <p className="text-center text-base leading-tight">
                        {lider.titulo} — {lider.artista}
                      </p>
                      <p className="text-sm text-texto/55">
                        {lider.ano} · {v(lider)} voto(s)
                      </p>
                    </>
                  ) : (
                    <p className="py-6 text-center text-sm text-texto/40">Sem votos ainda</p>
                  )}
                </li>
              );
            })}
          </ul>

          <section className="relative z-10 mt-10 w-full max-w-3xl">
            <h2 className="titulo-ouro text-center text-3xl font-extrabold">Ano a ano</h2>
            <ul className="mt-4 flex flex-col gap-1.5">
              {[...porAno.entries()].map(([ano, lista]) => {
                const total = lista.reduce((s, m) => s + v(m), 0);
                const ord = [...lista].sort((a, b) => v(b) - v(a));
                return (
                  <li key={ano} className="rounded border border-white/15 bg-black/50">
                    <button
                      type="button"
                      onClick={() => setAberto(aberto === ano ? null : ano)}
                      className="flex w-full items-center gap-3 px-3 pb-1.5 pt-2 text-left text-lg"
                      aria-expanded={aberto === ano}
                    >
                      <span className="w-14 text-ouro">{ano}</span>
                      <span className="flex-1 truncate">
                        {total > 0 ? `${ord[0].titulo} — ${ord[0].artista}` : <span className="text-texto/40">sem votos</span>}
                      </span>
                      <span className="text-sm text-texto/50">{total} voto(s)</span>
                    </button>
                    {aberto === ano && (
                      <ol className="flex flex-col gap-1 px-3 pb-3">
                        {ord.map((m, i) => {
                          const pct = total ? Math.round((v(m) / total) * 1000) / 10 : 0;
                          return (
                            <li key={m.id} className="relative overflow-hidden rounded px-2 pb-0.5 pt-1">
                              <span className="absolute inset-y-0 left-0 bg-ouro/20" style={{ width: `${pct}%` }} />
                              <span className="relative flex gap-2 font-sans text-sm tracking-normal">
                                <span className="w-5 text-ouro">{i + 1}</span>
                                <span className="flex-1 truncate">
                                  {m.titulo} <span className="text-texto/50">— {m.artista} · {nomeGenero(m.genero)}</span>
                                </span>
                                <span>{pct}%</span>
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
          </section>
        </>
      )}
    </main>
  );
}
