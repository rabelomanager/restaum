"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import { nomeGenero } from "@/lib/generos";
import { carregarFaixa, pausarPrevia } from "@/lib/faixa";
import {
  anosSelecionados,
  definirAnoAtual,
  gravarPreferencia,
  lerPreferencia,
  lerProgresso,
  salvarEscolha,
} from "@/lib/progresso";
import { modoOnline, totaisDoAno, votar, type Totais } from "@/lib/votos";
import { Capa } from "./Capa";
import { Icone } from "./Icone";

export function Jogo({ modulo, musicas: todas, anoInicial }: { modulo: string; musicas: Musica[]; anoInicial: number | null }) {
  const router = useRouter();
  const porAno = useMemo(() => agruparPorAno(todas), [todas]);
  const anos = useMemo(() => [...porAno.keys()], [porAno]);

  const [ano, setAno] = useState<number>(anoInicial && porAno.has(anoInicial) ? anoInicial : anos[0]);
  const [escolhaDoAno, setEscolhaDoAno] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ escolhida: string; totais: Totais | null } | null>(null);
  const [rapido, setRapido] = useState(false);
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [decadas, setDecadas] = useState<number[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Só os anos das décadas que o jogador escolheu ao começar.
  const anosJogo = useMemo(() => anosSelecionados(anos, decadas), [anos, decadas]);
  const feitos = anosJogo.filter((a) => escolhas[a]).length;
  const musicas = porAno.get(ano) ?? [];
  const proximo = anosJogo.find((a) => a > ano) ?? null;
  const anterior = anosJogo.findLast((a) => a < ano) ?? null;

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- sincroniza com localStorage */
    setRapido(lerPreferencia("modoRapido", false));
    const p = lerProgresso(modulo);
    setEscolhas(p.escolhas);
    setDecadas(p.decadas ?? null);
    setEscolhaDoAno(p.escolhas[ano] ?? null);
    setResultado(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    definirAnoAtual(modulo, ano);
    window.history.replaceState(null, "", `/${modulo}/jogar?ano=${ano}`);
    // pré-carrega capas do próximo ano
    if (proximo) for (const m of porAno.get(proximo) ?? []) carregarFaixa(m);
  }, [ano, modulo, proximo, porAno]);

  function irPara(a: number | null) {
    pausarPrevia();
    if (a === null) {
      router.push(`/${modulo}/mata-mata`);
      return;
    }
    setAno(a);
    window.scrollTo({ top: 0 });
  }

  async function salvar(m: Musica) {
    pausarPrevia();
    const p = salvarEscolha(modulo, ano, m.id, proximo);
    setEscolhas({ ...p.escolhas });
    setEscolhaDoAno(m.id);
    const envio = votar(modulo, ano, m.id).then((msg) => {
      setAviso(msg);
      if (msg) setTimeout(() => setAviso(null), 6000);
    });
    if (rapido) {
      irPara(proximo);
      return;
    }
    setResultado({ escolhida: m.id, totais: null });
    window.scrollTo({ top: 0 });
    await envio;
    const totais = await totaisDoAno(modulo, ano);
    setResultado({ escolhida: m.id, totais });
  }

  return (
    <main className="flex flex-1 flex-col pb-32">
      <header className="sticky top-0 z-40 border-b border-contorno/60 bg-fundo/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-2 sm:px-4">
          <Link href={`/${modulo}`} className="botao-icone" aria-label="Sair do jogo">
            <Icone nome="close" />
          </Link>

          <div className="flex items-center gap-1">
            <button type="button" className="botao-icone" onClick={() => anterior && irPara(anterior)} disabled={!anterior} aria-label="Ano anterior">
              <Icone nome="chevron_left" />
            </button>
            <div className="min-w-[92px] text-center">
              <p className="text-2xl font-extrabold leading-none tabular-nums tracking-tight sm:text-3xl">{ano}</p>
              <p className="mt-0.5 text-[11px] text-texto-3 tabular-nums">
                {feitos}/{anosJogo.length} salvos
              </p>
            </div>
            <button
              type="button"
              className="botao-icone"
              onClick={() => irPara(proximo)}
              disabled={!escolhaDoAno && !escolhas[ano]}
              aria-label={proximo ? "Próximo ano" : "Ir ao mata-mata"}
              title={!escolhaDoAno ? "Salve uma música para avançar" : undefined}
            >
              <Icone nome="chevron_right" />
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={rapido}
            onClick={() => {
              setRapido(!rapido);
              gravarPreferencia("modoRapido", !rapido);
            }}
            className="flex items-center gap-2 rounded-full py-1.5 pl-2 pr-1 text-sm text-texto-2 hover:text-texto"
            title="Modo rápido: pula a tela de resultado e vai direto para o próximo ano"
          >
            <Icone nome="bolt" tamanho={20} className={rapido ? "text-eletrico" : ""} />
            <span className="hidden sm:inline">Modo rápido</span>
            <span className={`relative h-6 w-10 rounded-full border-2 transition ${rapido ? "border-roxo bg-roxo" : "border-contorno-forte bg-sup-2"}`}>
              <span
                className={`absolute top-1/2 -translate-y-1/2 rounded-full transition-all ${
                  rapido ? "left-[18px] h-4 w-4 bg-white" : "left-1 h-3 w-3 bg-texto-3"
                }`}
              />
            </span>
          </button>
        </div>
        <div className="progresso h-[3px] rounded-none" role="progressbar" aria-label="Anos salvos" aria-valuemin={0} aria-valuemax={anosJogo.length} aria-valuenow={feitos}>
          <span className="rounded-none" style={{ width: `${(feitos / Math.max(anosJogo.length, 1)) * 100}%` }} />
        </div>
      </header>

      {aviso && (
        <p role="status" className="mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl rounded-xl bg-sup-2 px-4 py-3 text-sm text-texto-2">
          {aviso}
        </p>
      )}

      {!resultado ? (
        <section className="mx-auto w-full max-w-6xl px-4 pt-6">
          <p className="mb-4 text-sm text-texto-2">
            Ouça as prévias e <strong className="font-semibold text-texto">salve só uma</strong> música lançada em {ano}.
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {musicas.map((m, i) => (
              <CartaoMusica key={m.id} musica={m} posicao={i + 1} salva={escolhaDoAno === m.id} aoSalvar={() => salvar(m)} />
            ))}
          </ul>
        </section>
      ) : (
        <Resultado
          musicas={musicas}
          escolhida={resultado.escolhida}
          totais={resultado.totais}
          ano={ano}
          aoAvancar={() => irPara(proximo)}
          aoTrocar={() => setResultado(null)}
          ultimo={proximo === null}
        />
      )}
    </main>
  );
}

function CartaoMusica({ musica, posicao, salva, aoSalvar }: { musica: Musica; posicao: number; salva: boolean; aoSalvar: () => void }) {
  return (
    <li
      className={`cartao flex flex-col p-2.5 transition-colors sm:p-3 ${
        salva ? "bg-sup-2 ring-2 ring-roxo" : "hover:bg-sup-2"
      }`}
    >
      <Capa musica={musica} />
      <div className="flex flex-1 flex-col px-0.5 pt-3">
        <p className="line-clamp-2 text-[15px] font-semibold leading-snug">{musica.titulo}</p>
        <p className="mt-0.5 line-clamp-1 text-[13px] text-texto-2">{musica.artista}</p>
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-texto-3">
          <span className="truncate rounded-md bg-sup-3 px-1.5 py-0.5">{nomeGenero(musica.genero)}</span>
          <span className="tabular-nums">#{posicao}</span>
        </div>
        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={aoSalvar}
            className={`botao h-10 w-full text-sm ${salva ? "botao-contorno border-roxo text-[#e2ccff]" : "botao-tonal"}`}
            aria-pressed={salva}
          >
            <Icone nome={salva ? "check_circle" : "check"} cheio={salva} tamanho={18} />
            {salva ? "Salva" : "Salvar"}
          </button>
        </div>
      </div>
    </li>
  );
}

function Resultado({
  musicas,
  escolhida,
  totais,
  ano,
  aoAvancar,
  aoTrocar,
  ultimo,
}: {
  musicas: Musica[];
  escolhida: string;
  totais: Totais | null;
  ano: number;
  aoAvancar: () => void;
  aoTrocar: () => void;
  ultimo: boolean;
}) {
  const total = totais ? Object.values(totais).reduce((a, b) => a + b, 0) : 0;
  const ordenadas = [...musicas].sort((a, b) => (totais?.[b.id] ?? 0) - (totais?.[a.id] ?? 0));
  const m = musicas.find((x) => x.id === escolhida)!;

  return (
    <section className="mx-auto grid w-full max-w-5xl gap-6 px-4 pt-8 md:grid-cols-[280px_1fr]">
      <div className="cartao self-start p-4">
        <p className="mb-3 text-sm text-texto-3">Você salvou de {ano}</p>
        <Capa musica={m} />
        <p className="mt-3 text-xl font-bold leading-tight">{m.titulo}</p>
        <p className="text-texto-2">{m.artista}</p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={aoAvancar} className="botao botao-cheio w-full">
            {ultimo ? "Ir ao mata-mata" : "Próximo ano"} <Icone nome="arrow_forward" tamanho={20} />
          </button>
          <button type="button" onClick={aoTrocar} className="botao botao-texto w-full">
            Trocar escolha
          </button>
        </div>
      </div>

      <div className="cartao p-4 sm:p-6">
        <h2 className="text-lg font-semibold">{modoOnline ? `Como o público votou em ${ano}` : `Placar de ${ano}`}</h2>
        <p className="text-sm text-texto-3">
          {modoOnline ? `${total} voto(s)` : "Placar só deste aparelho por enquanto."}
        </p>
        {!totais ? (
          <div className="mt-4 space-y-2">
            {musicas.map((x) => (
              <div key={x.id} className="h-11 animate-pulse rounded-xl bg-sup-2" />
            ))}
          </div>
        ) : (
          <ol className="mt-4 flex flex-col gap-1.5">
            {ordenadas.map((x, i) => {
              const v = totais[x.id] ?? 0;
              const pct = total ? Math.round((v / total) * 1000) / 10 : 0;
              const minha = x.id === escolhida;
              return (
                <li key={x.id} className="relative overflow-hidden rounded-xl bg-sup-2">
                  <span
                    className={`absolute inset-y-0 left-0 transition-[width] duration-700 ${minha ? "bg-roxo/45" : "bg-sup-3"}`}
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="w-5 text-texto-3 tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className={minha ? "font-semibold" : ""}>{x.titulo}</span>
                      <span className="text-texto-3"> · {x.artista}</span>
                    </span>
                    {minha && <Icone nome="check_circle" cheio tamanho={18} className="text-eletrico" />}
                    <span className="w-12 text-right font-semibold tabular-nums">{pct}%</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
