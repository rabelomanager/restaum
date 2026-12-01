"use client";

import { useEffect, useMemo, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import { nomeGenero } from "@/lib/generos";
import { modoOnline, rankingMataMata, totaisDoModulo, type Totais } from "@/lib/votos";
import { Capa } from "./Capa";
import { Icone } from "./Icone";
import { CabecalhoTela } from "./CabecalhoTela";

/** Artista principal: tira participações ("feat. X", "part. Y"), mantém duplas como "Zé Neto & Cristiano". */
function artistaPrincipal(a: string): string {
  return a.split(/\s+(?:feat\.?|ft\.?|featuring|part\.?|participação de|com)\s+/i)[0].trim();
}

export function Rankings({ modulo, musicas }: { modulo: string; musicas: Musica[] }) {
  const porAno = useMemo(() => agruparPorAno(musicas), [musicas]);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  const [decada, setDecada] = useState<number | null>(null);
  const [campeas, setCampeas] = useState<{ musica_id: string; vitorias: number }[] | null>(null);
  const porId = useMemo(() => new Map(musicas.map((m) => [m.id, m])), [musicas]);

  useEffect(() => {
    totaisDoModulo(modulo).then(setTotais);
    rankingMataMata(modulo).then(setCampeas);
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
  const totalVotos = totais ? Object.values(totais).reduce((a, b) => a + b, 0) : 0;
  const maisSalvas = totais
    ? Object.entries(totais)
        .filter(([id]) => porId.has(id))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([id, votos]) => ({ m: porId.get(id)!, votos }))
    : null;
  const artistas = totais
    ? [
        ...musicas
          .reduce((mapa, m) => {
            const votos = v(m);
            if (!votos) return mapa;
            const nome = artistaPrincipal(m.artista);
            const atual = mapa.get(nome) ?? { nome, votos: 0, musicas: 0, capa: m, topo: 0 };
            atual.votos += votos;
            atual.musicas += 1;
            if (votos > atual.topo) {
              atual.topo = votos;
              atual.capa = m;
            }
            return mapa.set(nome, atual);
          }, new Map<string, { nome: string; votos: number; musicas: number; capa: Musica; topo: number }>())
          .values(),
      ]
        .sort((a, b) => b.votos - a.votos || b.musicas - a.musicas)
        .slice(0, 10)
    : null;
  const totalVitorias = campeas?.reduce((a, c) => a + c.vitorias, 0) ?? 0;
  const anosVisiveis = [...porAno.entries()].filter(([ano]) => decada === null || Math.floor(ano / 10) * 10 === decada);

  return (
    <main className="flex flex-1 flex-col pb-32">
      <CabecalhoTela
        voltar={`/${modulo}`}
        titulo="Rankings"
        subtitulo={modoOnline ? "As músicas mais salvas pelo público" : "Modo local: mostrando só as suas escolhas neste aparelho"}
      />

      <div className="mx-auto w-full max-w-5xl px-4">
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className="cartao p-4 sm:p-5" aria-labelledby="titulo-mais-salvas">
            <h2 id="titulo-mais-salvas" className="flex items-center gap-2 text-lg font-semibold">
              <Icone nome="leaderboard" tamanho={20} className="text-texto-2" /> Mais salvas de todos os tempos
            </h2>
            <p className="text-sm text-texto-3">{totalVotos} voto(s) no total</p>
            {!maisSalvas ? (
              <p className="mt-4 text-sm text-texto-3">Carregando…</p>
            ) : maisSalvas.length === 0 ? (
              <p className="mt-4 text-sm text-texto-2">Ninguém votou ainda.</p>
            ) : (
              <ol className="mt-3 flex flex-col gap-1">
                {maisSalvas.map(({ m, votos }, i) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl px-1.5 py-1.5 hover:bg-sup-2">
                    <span className="w-6 text-right text-sm font-bold tabular-nums text-texto-3">{i + 1}</span>
                    <Capa musica={m} tamanho="sm" comPlay={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{m.titulo}</span>
                      <span className="block truncate text-xs text-texto-3">
                        {m.artista} · {m.ano} · {nomeGenero(m.genero)}
                      </span>
                    </span>
                    <span className="text-right text-sm font-semibold tabular-nums">
                      {votos}
                      <span className="block text-[11px] font-normal text-texto-3">
                        {Math.round((votos / Math.max(totalVotos, 1)) * 1000) / 10}%
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="cartao self-start p-4 sm:p-5" aria-labelledby="titulo-campeas">
            <h2 id="titulo-campeas" className="flex items-center gap-2 text-lg font-semibold">
              <Icone nome="emoji_events" tamanho={20} className="text-texto-2" /> Campeãs do mata-mata
            </h2>
            <p className="text-sm text-texto-3">
              {modoOnline ? `${totalVitorias} mata-mata(s) concluído(s)` : "Disponível com o placar online."}
            </p>
            {campeas && campeas.length > 0 ? (
              <ol className="mt-3 flex flex-col gap-1">
                {campeas.slice(0, 10).map((c, i) => {
                  const m = porId.get(c.musica_id);
                  if (!m) return null;
                  return (
                    <li key={c.musica_id} className="flex items-center gap-3 rounded-xl px-1.5 py-1.5">
                      <span className="w-6 text-right text-sm font-bold tabular-nums text-texto-3">{i + 1}</span>
                      <Capa musica={m} tamanho="sm" comPlay={false} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{m.titulo}</span>
                        <span className="block truncate text-xs text-texto-3">{m.artista} · {m.ano}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{c.vitorias}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              modoOnline && campeas && <p className="mt-4 text-sm text-texto-2">Ninguém terminou um mata-mata ainda.</p>
            )}
          </section>
        </div>

        <section className="cartao mt-4 p-4 sm:p-5" aria-labelledby="titulo-artistas">
          <h2 id="titulo-artistas" className="flex items-center gap-2 text-lg font-semibold">
            <Icone nome="album" tamanho={20} className="text-texto-2" /> Artistas mais escolhidos
          </h2>
          <p className="text-sm text-texto-3">Somando os votos de todas as músicas de cada artista</p>
          {!artistas ? (
            <p className="mt-4 text-sm text-texto-3">Carregando…</p>
          ) : artistas.length === 0 ? (
            <p className="mt-4 text-sm text-texto-2">Ninguém votou ainda.</p>
          ) : (
            <ol className="mt-3 grid grid-cols-1 gap-1 sm:grid-cols-2 sm:gap-x-4">
              {artistas.map((a, i) => (
                <li key={a.nome} className="flex items-center gap-3 rounded-xl px-1.5 py-1.5 hover:bg-sup-2">
                  <span className="w-6 text-right text-sm font-bold tabular-nums text-texto-3">{i + 1}</span>
                  <Capa musica={a.capa} tamanho="sm" comPlay={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.nome}</span>
                    <span className="block truncate text-xs text-texto-3">
                      {a.musicas} {a.musicas === 1 ? "música votada" : "músicas votadas"}
                    </span>
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums">
                    {a.votos}
                    <span className="block text-[11px] font-normal text-texto-3">
                      {Math.round((a.votos / Math.max(totalVotos, 1)) * 1000) / 10}%
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <h2 className="mt-10 text-lg font-semibold">Líderes de cada década</h2>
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
