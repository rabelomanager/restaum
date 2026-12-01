"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Musica } from "@/lib/tipos";
import {
  carregarFaixa,
  definirProxima,
  encerrarPrevia,
  fecharPlayer,
  pausarPrevia,
  preCarregar,
  quandoTocar,
  temPrevia,
  tocarPrevia,
  usePlayer,
} from "@/lib/faixa";
import { nomeGenero } from "@/lib/generos";
import { gravarMataMata, lerMataMata, lerProgresso, type Confronto, type MataMata as MM } from "@/lib/progresso";
import { modoOnline, rankingMataMata, registrarCampeao } from "@/lib/votos";
import { Capa } from "./Capa";
import { CompartilharCampea } from "./CompartilharCampea";
import { LevePraCasa } from "./Indicacoes";
import { Icone } from "./Icone";
import { CabecalhoTela } from "./CabecalhoTela";

const TOCA_S = 10; // segundos de áudio que cada música do duelo toca
const PAUSA_MS = 700; // silêncio entre as duas
const FADE_MS = 250; // a que sai abaixa nesse tempo (encerrarPrevia)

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

export function MataMata({ modulo, musicas }: { modulo: string; musicas: Musica[] }) {
  const porId = useMemo(() => new Map(musicas.map((m) => [m.id, m])), [musicas]);
  const getMusica = (id: string) => porId.get(id);
  const [mm, setMm] = useState<MM | null>(null);
  const [escolhas, setEscolhas] = useState<string[] | null>(null);
  const [ranking, setRanking] = useState<{ musica_id: string; vitorias: number }[] | null>(null);
  // qual lado do duelo está tocando (0 = esquerda, 1 = direita)
  const [lado, setLado] = useState<0 | 1 | null>(null);
  const [semAutoplay, setSemAutoplay] = useState(false);
  const pularRef = useRef<(() => void) | null>(null);
  const player = usePlayer();

  useEffect(() => {
    const ids = Object.entries(lerProgresso(modulo).escolhas)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([, id]) => id)
      .filter((id) => porId.has(id));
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
  }, [modulo, porId]);

  const rodadaAtualId = mm?.rodadas[mm.rodadas.length - 1]?.find((c) => !c.vencedor);
  const chaveDuelo = rodadaAtualId?.b ? `${rodadaAtualId.a}|${rodadaAtualId.b}` : null;

  // Em cada duelo, toca 10 s da primeira, 0,7 s de silêncio e 10 s da segunda.
  useEffect(() => {
    if (!chaveDuelo) return;
    const ids = chaveDuelo.split("|");
    for (const id of ids) preCarregar({ id });
    let vivo = true;
    const timers: number[] = [];
    const cancelamentos: (() => void)[] = [];
    const tocar = (i: 0 | 1) => {
      const m = porId.get(ids[i]);
      if (!vivo || !m) return;
      setLado(i);
      // 10 s de áudio tocando de verdade (carregamento lento não conta)
      let feito = false;
      const seguir = () => {
        if (!vivo || feito) return;
        feito = true;
        cancelar();
        encerrarPrevia(m.id);
        if (i === 0) timers.push(window.setTimeout(() => tocar(1), FADE_MS + PAUSA_MS));
        else timers.push(window.setTimeout(() => vivo && setLado(null), FADE_MS));
      };
      const cancelar = quandoTocar(m.id, TOCA_S, seguir);
      cancelamentos.push(cancelar);
      // botão "próxima" do player: da primeira pula direto para a segunda
      pularRef.current =
        i === 0
          ? () => {
              if (!vivo || feito) return;
              feito = true;
              cancelar();
              tocar(1);
            }
          : null;
      // nunca fica preso numa música que não carrega
      timers.push(window.setTimeout(seguir, 30_000));
      carregarFaixa(m).then((f) => {
        if (!vivo) return;
        tocarPrevia(m, f).then((ok) => {
          if (!vivo) return;
          if (!ok && !temPrevia(m.id)) timers.push(window.setTimeout(seguir, 2500));
          else setSemAutoplay(!ok);
        });
      });
    };
    timers.push(window.setTimeout(() => tocar(0), 400));
    return () => {
      vivo = false;
      pularRef.current = null;
      timers.forEach(clearTimeout);
      cancelamentos.forEach((c) => c());
    };
  }, [chaveDuelo, porId]);

  // o player mostra "próxima" enquanto a primeira música do duelo toca
  useEffect(() => definirProxima(lado === 0 ? () => pularRef.current?.() : null), [lado]);

  // sair do mata-mata fecha o player
  useEffect(() => () => fecharPlayer(), []);

  async function escolher(vencedor: string) {
    if (!mm) return;
    pausarPrevia();
    setLado(null);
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
        rankingMataMata(modulo, true).then(setRanking);
      }
    }
  }

  function refazer() {
    if (!escolhas || escolhas.length < 2) return;
    const n = novoMataMata(escolhas);
    gravarMataMata(modulo, n);
    setMm(n);
  }

  /** Quanto dos 10 s esta música já tocou (0 a 1). */
  const progressoDe = (id: string) =>
    player.musica?.id === id ? Math.min(1, (player.progresso * player.duracao) / TOCA_S) : 0;

  if (escolhas === null) return null;

  const rodadaAtual = mm?.rodadas[mm.rodadas.length - 1];
  const confronto = rodadaAtual?.find((c) => !c.vencedor);
  const campeao = mm?.campeao ? getMusica(mm.campeao) : undefined;
  const totalVitorias = ranking?.reduce((s, r) => s + r.vitorias, 0) ?? 0;
  const duelos = rodadaAtual?.filter((c) => c.b) ?? [];
  const feitosNaRodada = duelos.filter((c) => c.vencedor).length;

  return (
    <main className="flex flex-1 flex-col pb-32">
      <CabecalhoTela voltar={`/${modulo}`} titulo={campeao ? "A última que resta" : "Mata-mata"} subtitulo="Suas músicas salvas em duelos até sobrar uma" />

      <div className="mx-auto w-full max-w-5xl px-4">
        {escolhas.length < 2 && (
          <div className="cartao mt-6 flex flex-col items-center p-8 text-center">
            <Icone nome="swords" tamanho={40} className="text-texto-3" />
            <p className="mt-3 text-lg font-semibold">Salve pelo menos 2 anos para montar o seu mata-mata.</p>
            <Link href={`/${modulo}`} className="botao botao-cheio mt-5">
              <Icone nome="play_arrow" cheio /> Jogar
            </Link>
          </div>
        )}

        {confronto && rodadaAtual && mm && (
          <section className="mt-6">
            <div className="mb-4 flex items-center justify-between text-sm">
              <span className="font-semibold">Rodada {mm.rodadas.length}</span>
              <span className="text-texto-2 tabular-nums">
                Duelo {feitosNaRodada + 1} de {duelos.length}
              </span>
            </div>
            <div className="progresso mb-6">
              <span style={{ width: `${(feitosNaRodada / Math.max(duelos.length, 1)) * 100}%` }} />
            </div>
            {semAutoplay && lado !== null && (
              <button
                type="button"
                onClick={() => {
                  const m = getMusica(lado === 0 ? confronto.a : confronto.b!);
                  if (m) carregarFaixa(m).then((f) => tocarPrevia(m, f).then((ok) => setSemAutoplay(!ok)));
                }}
                className="mx-auto mb-4 flex w-full max-w-2xl items-center gap-3 rounded-2xl bg-roxo px-4 py-3 text-left text-sm font-medium text-white"
              >
                <Icone nome="play_arrow" cheio tamanho={24} />
                O navegador segurou o som. Toque aqui para ouvir.
              </button>
            )}
            <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
              <Lutador musica={getMusica(confronto.a)!} tocando={lado === 0} progresso={progressoDe(confronto.a)} aoEscolher={() => escolher(confronto.a)} />
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sup-2 text-sm font-bold text-texto-2 sm:h-14 sm:w-14 sm:text-base">
                VS
              </span>
              <Lutador musica={getMusica(confronto.b!)!} tocando={lado === 1} progresso={progressoDe(confronto.b!)} aoEscolher={() => escolher(confronto.b!)} />
            </div>
          </section>
        )}

        {campeao && (
          <section className="cartao mt-6 grid grid-cols-1 items-center gap-6 p-5 sm:grid-cols-[260px_minmax(0,1fr)] sm:p-8">
            <Capa musica={campeao} className="mx-auto max-w-[260px]" />
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-texto-2">
                <Icone nome="emoji_events" cheio tamanho={20} className="text-eletrico" /> Campeã · {campeao.ano}
              </p>
              <p className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{campeao.titulo}</p>
              <p className="mt-1 text-lg text-texto-2">{campeao.artista}</p>
              <div className="mt-6 flex flex-wrap items-start gap-2">
                <CompartilharCampea
                  modulo={modulo}
                  campea={campeao}
                  vice={viceDe(mm!, campeao.id, getMusica)}
                  participantes={escolhas.length}
                />
                <Link href={`/${modulo}/escolhas`} className="botao botao-contorno">
                  <Icone nome="queue_music" tamanho={20} /> Criar playlist
                </Link>
                <button type="button" onClick={refazer} className="botao botao-contorno">
                  <Icone nome="restart_alt" tamanho={20} /> Refazer mata-mata
                </button>
              </div>
              <div className="mt-5 max-w-md">
                <LevePraCasa musica={campeao} titulo="O vinil da sua campeã" />
              </div>
            </div>
          </section>
        )}

        <section className="mt-10">
          <h2 className="text-xl font-bold">Ranking geral do mata-mata</h2>
          {!modoOnline ? (
            <p className="mt-1 text-sm text-texto-3">Disponível quando o Supabase estiver conectado.</p>
          ) : !ranking ? (
            <p className="mt-1 text-sm text-texto-3">Carregando…</p>
          ) : ranking.length === 0 ? (
            <p className="mt-1 text-sm text-texto-3">Ninguém terminou um mata-mata ainda. Seja o primeiro!</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-texto-3">{totalVitorias} mata-matas concluídos</p>
              <ol className="cartao mt-3 divide-y divide-contorno/60 overflow-hidden">
                {ranking.slice(0, 100).map((r, i) => {
                  const m = getMusica(r.musica_id);
                  if (!m) return null;
                  return (
                    <li key={r.musica_id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                      <span className="w-6 text-right font-semibold text-texto-3 tabular-nums">{i + 1}</span>
                      <Capa musica={m} tamanho="sm" comPlay={false} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{m.titulo}</span>
                        <span className="block truncate text-texto-3">
                          {m.artista} · {m.ano}
                        </span>
                      </span>
                      <span className="text-right tabular-nums text-texto-2">
                        {Math.round((r.vitorias / totalVitorias) * 1000) / 10}%
                        <span className="block text-xs text-texto-3">{r.vitorias} vitórias</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </section>

        {mm && mm.rodadas.some((r) => r.some((c) => c.b && c.vencedor)) && (
          <section className="mt-10">
            <h2 className="text-xl font-bold">Seu chaveamento</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {mm.rodadas.map((r, i) => {
                const feitos = r.filter((c) => c.b && c.vencedor);
                if (!feitos.length) return null;
                return (
                  <div key={i} className="cartao p-4">
                    <h3 className="mb-2 text-sm font-semibold text-texto-2">Rodada {i + 1}</h3>
                    <ul className="flex flex-col gap-1.5">
                      {feitos.map((c, j) => (
                        <li key={j} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px]">
                          <Lado m={getMusica(c.a)} venceu={c.vencedor === c.a} />
                          <span className="text-texto-3">vs</span>
                          <Lado m={getMusica(c.b!)} venceu={c.vencedor === c.b} />
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

/** Quem perdeu a final para a campeã. */
function viceDe(mm: MM, campeaId: string, getMusica: (id: string) => Musica | undefined): Musica | null {
  for (const rodada of [...mm.rodadas].reverse())
    for (const c of rodada)
      if (c.b && c.vencedor === campeaId) return getMusica(c.a === campeaId ? c.b : c.a) ?? null;
  return null;
}

function Lutador({
  musica,
  tocando,
  progresso,
  aoEscolher,
}: {
  musica: Musica;
  tocando: boolean;
  progresso: number;
  aoEscolher: () => void;
}) {
  return (
    <div className={`cartao flex min-w-0 flex-col p-2.5 transition-colors sm:p-4 ${tocando ? "bg-sup-2 ring-2 ring-eletrico/70" : ""}`}>
      <Capa musica={musica} />
      <div className="progresso mt-2 h-1" aria-hidden>
        {tocando && <span style={{ width: `${progresso * 100}%` }} />}
      </div>
      <p className="mt-3 line-clamp-2 text-base font-semibold leading-snug sm:text-lg">{musica.titulo}</p>
      <p className="line-clamp-1 text-sm text-texto-2">{musica.artista}</p>
      <p className="mt-1 text-xs text-texto-3">
        {musica.ano} · {nomeGenero(musica.genero)}
      </p>
      <button type="button" onClick={aoEscolher} className="botao botao-tonal mt-3 h-10 w-full text-sm">
        <Icone nome="check" tamanho={18} /> Fica
      </button>
    </div>
  );
}

function Lado({ m, venceu }: { m: Musica | undefined; venceu: boolean }) {
  if (!m) return <span />;
  return (
    <span className={`flex min-w-0 items-center gap-1 ${venceu ? "text-texto" : "text-texto-3 line-through"}`}>
      {venceu && <Icone nome="check" tamanho={14} className="shrink-0 text-eletrico" />}
      <span className="truncate">
        {m.ano} · {m.titulo}
      </span>
    </span>
  );
}
