"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMusica, type Musica } from "@/lib/catalogo";
import { pararPrevia } from "@/lib/faixa";
import { gravarMataMata, lerMataMata, lerProgresso, type Confronto, type MataMata as MM } from "@/lib/progresso";
import { modoOnline, rankingMataMata, registrarCampeao } from "@/lib/votos";
import { Capa } from "./Capa";
import { BotaoFechar, Discos } from "./Moldura";

function embaralhar<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function montarRodada(ids: string[]): Confronto[] {
  const r: Confronto[] = [];
  for (let i = 0; i < ids.length; i += 2) {
    const b = ids[i + 1] ?? null;
    r.push(b ? { a: ids[i], b } : { a: ids[i], b: null, vencedor: ids[i] }); // ímpar: passa direto
  }
  return r;
}

function novoMataMata(ids: string[]): MM {
  return { rodadas: [montarRodada(embaralhar(ids))] };
}

export function MataMata({ modulo }: { modulo: string }) {
  const [mm, setMm] = useState<MM | null>(null);
  const [escolhas, setEscolhas] = useState<string[] | null>(null);
  const [ranking, setRanking] = useState<{ musica_id: string; vitorias: number }[] | null>(null);

  useEffect(() => {
    const ids = Object.entries(lerProgresso(modulo).escolhas)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([, id]) => id)
      .filter((id) => getMusica(id));
    let atual = lerMataMata(modulo);
    if (ids.length >= 2 && !atual) {
      atual = novoMataMata(ids);
      gravarMataMata(modulo, atual);
    }
    /* eslint-disable react-hooks/set-state-in-effect -- carrega estado do localStorage */
    setEscolhas(ids);
    setMm(atual);
    /* eslint-enable react-hooks/set-state-in-effect */
    rankingMataMata(modulo).then(setRanking);
    return () => pararPrevia();
  }, [modulo]);

  async function escolher(vencedor: string) {
    if (!mm) return;
    pararPrevia();
    const rodadas = mm.rodadas.map((r) => r.map((c) => ({ ...c })));
    const rodada = rodadas[rodadas.length - 1];
    const c = rodada.find((x) => !x.vencedor)!;
    c.vencedor = vencedor;
    const novo: MM = { ...mm, rodadas };
    if (rodada.every((x) => x.vencedor)) {
      const vencedores = rodada.map((x) => x.vencedor!);
      if (vencedores.length === 1) novo.campeao = vencedores[0];
      // embaralha para a "folga" (número ímpar) não cair sempre na mesma música
      else rodadas.push(montarRodada(embaralhar(vencedores)));
    }
    setMm(novo);
    gravarMataMata(modulo, novo);

    if (novo.campeao && !novo.enviado) {
      const campeao = getMusica(novo.campeao)!;
      const ok = await registrarCampeao(modulo, campeao.id, campeao.ano, escolhas?.length ?? 0, novo.rodadas);
      if (ok) {
        const enviado = { ...novo, enviado: true };
        setMm(enviado);
        gravarMataMata(modulo, enviado);
        rankingMataMata(modulo).then(setRanking);
      }
    }
  }

  function refazer() {
    if (!escolhas || escolhas.length < 2) return;
    const n = novoMataMata(escolhas);
    gravarMataMata(modulo, n);
    setMm(n);
  }

  if (escolhas === null) return null;

  const rodadaAtual = mm?.rodadas[mm.rodadas.length - 1];
  const confronto = rodadaAtual?.find((c) => !c.vencedor);
  const campeao = mm?.campeao ? getMusica(mm.campeao) : undefined;
  const totalVitorias = ranking?.reduce((s, r) => s + r.vitorias, 0) ?? 0;

  return (
    <main className="relative flex flex-1 flex-col items-center overflow-hidden px-4 pb-16">
      <Discos />
      <div className="relative z-10 flex w-full max-w-5xl justify-end pt-4">
        <BotaoFechar href={`/${modulo}`} />
      </div>
      <h1 className="titulo-ouro relative z-10 text-center text-[clamp(2.4rem,7vw,4.5rem)] font-extrabold leading-none">
        {campeao ? "A ÚLTIMA QUE RESTA" : "MATA-MATA"}
      </h1>

      {escolhas.length < 2 && (
        <div className="relative z-10 mt-6 max-w-md text-center">
          <p className="text-xl text-texto/80">Salve pelo menos 2 anos para montar o seu mata-mata.</p>
          <p className="mt-1 font-sans text-sm tracking-normal text-texto/55">
            Suas músicas salvas se enfrentam em duelos até sobrar uma só.
          </p>
          <Link href={`/${modulo}/jogar`} className="btn btn-ouro mx-auto mt-4 w-60">
            Jogar
          </Link>
        </div>
      )}

      {confronto && rodadaAtual && mm && (
        <section className="relative z-10 mt-4 flex w-full max-w-3xl flex-col items-center">
          <p className="text-lg text-texto/70">
            Rodada {mm.rodadas.length} · duelo {rodadaAtual.indexOf(confronto) + 1} de {rodadaAtual.filter((c) => c.b).length}
          </p>
          <p className="mb-3 font-sans text-sm tracking-normal text-texto/50">Qual fica?</p>
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6">
            <Lutador musica={getMusica(confronto.a)!} aoEscolher={() => escolher(confronto.a)} />
            <span className="titulo-ouro text-3xl font-extrabold sm:text-5xl">VS</span>
            <Lutador musica={getMusica(confronto.b!)!} aoEscolher={() => escolher(confronto.b!)} />
          </div>
        </section>
      )}

      {campeao && (
        <section className="relative z-10 mt-4 flex flex-col items-center">
          <p className="text-xl text-texto/70">{campeao.ano}</p>
          <div className="mt-2 w-[min(300px,70vw)] rounded-lg border-4 border-ouro p-1 shadow-[0_0_40px_rgba(252,196,25,.35)]">
            <Capa musica={campeao} tamanho="lg" />
          </div>
          <p className="titulo-ouro mt-4 text-center text-3xl font-extrabold">
            {campeao.titulo} — {campeao.artista}
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={refazer} className="btn px-5 text-lg">
              Refazer mata-mata
            </button>
            <Link href={`/${modulo}/escolhas`} className="btn btn-ouro px-5 text-lg">
              Criar playlist
            </Link>
          </div>
        </section>
      )}

      <section className="relative z-10 mt-10 w-full max-w-2xl">
        <h2 className="titulo-ouro border-t border-white/20 pt-6 text-center text-3xl font-extrabold">Ranking geral do mata-mata</h2>
        {!modoOnline ? (
          <p className="mt-2 text-center font-sans text-sm tracking-normal text-texto/55">
            Disponível quando o Supabase estiver conectado.
          </p>
        ) : !ranking ? (
          <p className="mt-2 text-center text-texto/50">Carregando…</p>
        ) : ranking.length === 0 ? (
          <p className="mt-2 text-center text-texto/50">Ninguém terminou um mata-mata ainda. Seja o primeiro!</p>
        ) : (
          <>
            <p className="mt-1 text-center text-texto/55">{totalVitorias} mata-matas concluídos</p>
            <ol className="mt-3 flex flex-col gap-1">
              {ranking.slice(0, 100).map((r, i) => {
                const m = getMusica(r.musica_id);
                if (!m) return null;
                return (
                  <li key={r.musica_id} className="flex items-center gap-3 rounded border border-white/10 bg-black/40 px-3 pb-1 pt-1.5 text-lg">
                    <span className="w-8 text-ouro">{i + 1}</span>
                    <span className="flex-1 truncate">
                      {m.titulo} <span className="text-texto/50">— {m.artista} · {m.ano}</span>
                    </span>
                    <span className="text-texto/70">
                      {Math.round((r.vitorias / totalVitorias) * 1000) / 10}% ({r.vitorias})
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>

      {mm && mm.rodadas.some((r) => r.some((c) => c.b && c.vencedor)) && (
        <section className="relative z-10 mt-10 w-full max-w-2xl">
          <h2 className="titulo-ouro border-t border-white/20 pt-6 text-center text-3xl font-extrabold">Seu chaveamento</h2>
          {mm.rodadas.map((r, i) => (
            <div key={i} className="mt-4">
              <h3 className="text-xl text-ouro">Rodada {i + 1}</h3>
              <ul className="mt-1 flex flex-col gap-1">
                {r
                  .filter((c) => c.b && c.vencedor)
                  .map((c, j) => (
                    <li key={j} className="grid grid-cols-[1fr_auto_1fr] gap-2 font-sans text-sm tracking-normal">
                      <Lado id={c.a} venceu={c.vencedor === c.a} />
                      <span className="text-texto/40">vs</span>
                      <Lado id={c.b!} venceu={c.vencedor === c.b} />
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

function Lutador({ musica, aoEscolher }: { musica: Musica; aoEscolher: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="w-full max-w-[260px] rounded-md border-[5px] border-[#f3ecdc] p-0.5">
        <Capa musica={musica} />
      </div>
      <p className="text-center text-lg leading-tight text-[#f7d58b] sm:text-xl">{musica.titulo}</p>
      <p className="-mt-1 text-center text-sm text-texto/75">
        {musica.artista} · {musica.ano}
      </p>
      <button type="button" onClick={aoEscolher} className="btn btn-ouro w-28 py-1.5 text-lg">
        Fica
      </button>
    </div>
  );
}

function Lado({ id, venceu }: { id: string; venceu: boolean }) {
  const m = getMusica(id);
  if (!m) return <span />;
  return (
    <span className={`truncate ${venceu ? "text-ouro" : "text-texto/40 line-through"}`}>
      {m.ano} · {m.titulo}
    </span>
  );
}
