"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import {
  anosSelecionados,
  decadasDosAnos,
  gravarMataMata,
  iniciarJogo,
  lerProgresso,
  type Progresso,
} from "@/lib/progresso";
import { Icone } from "./Icone";
import { navegar } from "./Transicao";
import { Tutorial, tutorialJaVisto } from "./Tutorial";

function rotuloDecadas(decadas: number[] | null | undefined, todas: number[]): string {
  if (!decadas || decadas.length === 0 || decadas.length === todas.length) return "Todas as décadas";
  return [...decadas]
    .sort((a, b) => a - b)
    .map((d) => `Anos ${String(d).slice(2)}`)
    .join(" · ");
}

export function MenuModulo({ modulo, musicas }: { modulo: string; musicas: Musica[] }) {
  const router = useRouter();
  const todosAnos = useMemo(() => [...agruparPorAno(musicas).keys()], [musicas]);
  const todasDecadas = decadasDosAnos(todosAnos);
  const [prog, setProg] = useState<Progresso | null>(null);
  const [verAnos, setVerAnos] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [confirmandoNovo, setConfirmandoNovo] = useState(false);
  // primeiro jogo no aparelho: mostra o tutorial antes de abrir o primeiro ano
  const [tutorialPara, setTutorialPara] = useState<string | null>(null);

  useEffect(() => {
    // localStorage só existe no navegador
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProg(lerProgresso(modulo));
  }, [modulo]);

  const anos = anosSelecionados(todosAnos, prog?.decadas);
  const feitos = prog ? anos.filter((a) => prog.escolhas[a]).length : 0;
  const completo = anos.length > 0 && feitos >= anos.length;
  const anoContinuar =
    (prog?.anoAtual && anos.includes(prog.anoAtual) ? prog.anoAtual : null) ?? anos.find((a) => !prog?.escolhas[a]) ?? anos[0];
  const mostrarSeletor = prog !== null && (feitos === 0 || escolhendo);

  /** Novo jogo: apaga todas as escolhas e o mata-mata deste módulo e volta ao seletor de décadas. */
  function resetar() {
    iniciarJogo(modulo, prog?.decadas ?? null, todosAnos[0]);
    gravarMataMata(modulo, null);
    setProg(lerProgresso(modulo));
    setConfirmandoNovo(false);
    setEscolhendo(true);
  }

  function comecar(decadas: number[]) {
    const lista = decadas.length === todasDecadas.length ? null : decadas;
    const primeiro = anosSelecionados(todosAnos, lista)[0];
    iniciarJogo(modulo, lista, primeiro);
    gravarMataMata(modulo, null);
    const destino = `/${modulo}/jogar?ano=${primeiro}`;
    if (tutorialJaVisto()) navegar(router, destino);
    else {
      router.prefetch(destino);
      setTutorialPara(destino);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      {tutorialPara && (
        <Tutorial aoFechar={() => navegar(router, tutorialPara)} aoCancelar={() => setTutorialPara(null)} />
      )}
      {/* Cartão principal: começar / continuar */}
      <section className="cartao p-5 sm:p-7" aria-live="polite">
        {prog === null ? (
          <div className="h-48 animate-pulse rounded-xl bg-sup-2" />
        ) : mostrarSeletor ? (
          <SeletorDecadas
            decadas={todasDecadas}
            anos={todosAnos}
            inicial={prog.decadas ?? todasDecadas}
            temProgresso={feitos > 0}
            aoCancelar={feitos > 0 ? () => setEscolhendo(false) : undefined}
            aoConfirmar={comecar}
          />
        ) : (
          <div className="flex h-full flex-col">
            <p className="text-sm text-texto-3">Seu jogo</p>
            <p className="mt-1 text-2xl font-bold">
              {completo ? "Todos os anos salvos!" : `Parou em ${anoContinuar}`}
            </p>
            <p className="mt-1 text-sm text-texto-2">{rotuloDecadas(prog.decadas, todasDecadas)}</p>
            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-texto-2">Progresso</span>
                <span className="font-semibold tabular-nums">
                  {feitos}/{anos.length} anos
                </span>
              </div>
              <div className="progresso h-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={anos.length} aria-valuenow={feitos}>
                <span style={{ width: `${(feitos / anos.length) * 100}%` }} />
              </div>
            </div>
            {confirmandoNovo ? (
              <div className="mt-6 rounded-2xl border border-contorno-forte bg-sup-2 p-4" role="alertdialog" aria-labelledby="titulo-novo">
                <p id="titulo-novo" className="font-semibold">
                  Começar do zero?
                </p>
                <p className="mt-1 text-sm text-texto-2">
                  Isso apaga as {feitos} escolhas deste módulo e o seu mata-mata. Quando você votar de novo, o placar geral troca o
                  seu voto antigo pelo novo.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={resetar} className="botao botao-cheio">
                    <Icone nome="restart_alt" tamanho={20} /> Apagar e começar
                  </button>
                  <button type="button" onClick={() => setConfirmandoNovo(false)} className="botao botao-texto">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link
                  href={completo ? `/${modulo}/jogar?ano=${anos[0]}` : `/${modulo}/jogar?ano=${anoContinuar}`}
                  className="group flex items-start gap-3 rounded-2xl bg-roxo p-4 text-white transition hover:bg-roxo-claro"
                >
                  <Icone nome="play_arrow" cheio tamanho={26} className="mt-0.5" />
                  <span>
                    <span className="block font-semibold">Continuar</span>
                    <span className="block text-sm text-white/80">Abre com os votos que você já fez ({feitos} salvos)</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmandoNovo(true)}
                  className="flex items-start gap-3 rounded-2xl border border-contorno-forte p-4 text-left transition hover:bg-sup-2"
                >
                  <Icone nome="restart_alt" tamanho={24} className="mt-0.5 text-texto-2" />
                  <span>
                    <span className="block font-semibold">Novo jogo</span>
                    <span className="block text-sm text-texto-3">Reseta todas as suas escolhas</span>
                  </span>
                </button>
              </div>
            )}
            {completo && !confirmandoNovo && (
              <Link href={`/${modulo}/mata-mata`} className="botao botao-contorno mt-2">
                <Icone nome="swords" tamanho={20} /> Jogar o mata-mata
              </Link>
            )}
          </div>
        )}
      </section>

      {/* Atalhos */}
      <nav className="grid grid-cols-2 gap-3" aria-label="Atalhos">
        <Atalho href={`/${modulo}/mata-mata`} icone="swords" titulo="Mata-mata" texto="Suas escolhas em duelos" />
        <Atalho href={`/${modulo}/rankings`} icone="leaderboard" titulo="Rankings" texto="O que o público salvou" />
        <Atalho
          href={`/${modulo}/escolhas`}
          icone="library_music"
          titulo="Suas escolhas"
          texto={prog ? `${feitos} salvas · criar playlist` : "Criar playlist"}
        />
        <button
          type="button"
          onClick={() => setVerAnos((v) => !v)}
          aria-expanded={verAnos}
          className="cartao flex flex-col items-start gap-3 p-4 text-left transition hover:bg-sup-2"
        >
          <Icone nome="calendar_month" className="text-texto-2" />
          <span>
            <span className="block font-semibold">Pular para o ano</span>
            <span className="block text-sm text-texto-3">Escolha um ano específico</span>
          </span>
        </button>
      </nav>

      {verAnos && (
        <section className="cartao p-4 lg:col-span-2" aria-label="Anos">
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {anos.map((a) => {
              const salvo = Boolean(prog?.escolhas[a]);
              return (
                <Link
                  key={a}
                  href={`/${modulo}/jogar?ano=${a}`}
                  className={`flex h-10 items-center justify-center gap-1 rounded-[10px] text-sm font-medium tabular-nums transition ${
                    salvo ? "bg-sup-3 text-texto" : "text-texto-2 hover:bg-sup-2 hover:text-texto"
                  }`}
                >
                  {salvo && <Icone nome="check" tamanho={14} className="text-eletrico" />}
                  {a}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function Atalho({ href, icone, titulo, texto }: { href: string; icone: string; titulo: string; texto: string }) {
  return (
    <Link href={href} className="cartao flex flex-col items-start gap-3 p-4 transition hover:bg-sup-2">
      <Icone nome={icone} className="text-texto-2" />
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-texto-3">{texto}</span>
      </span>
    </Link>
  );
}

function SeletorDecadas({
  decadas,
  anos,
  inicial,
  temProgresso,
  aoCancelar,
  aoConfirmar,
}: {
  decadas: number[];
  anos: number[];
  inicial: number[];
  temProgresso: boolean;
  aoCancelar?: () => void;
  aoConfirmar: (decadas: number[]) => void;
}) {
  const [sel, setSel] = useState<number[]>(inicial);
  const todas = sel.length === decadas.length;
  const totalAnos = anosSelecionados(anos, sel).length;

  function alternar(d: number) {
    setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort((a, b) => a - b)));
  }

  return (
    <div>
      <h2 className="text-xl font-bold sm:text-2xl">Quais décadas você quer jogar?</h2>
      <p className="mt-1 text-sm text-texto-2">Escolha uma ou mais. Dá para mudar depois começando um jogo novo.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="chip" aria-pressed={todas} onClick={() => setSel(todas ? [] : decadas)}>
          {todas && <Icone nome="check" tamanho={18} />}
          Todas
        </button>
        {decadas.map((d) => {
          const ativo = sel.includes(d);
          return (
            <button key={d} type="button" className="chip" aria-pressed={ativo} onClick={() => alternar(d)}>
              {ativo && <Icone nome="check" tamanho={18} />}
              Anos {String(d).slice(2)}
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => aoConfirmar(sel)} disabled={sel.length === 0} className="botao botao-cheio">
          <Icone nome="play_arrow" cheio tamanho={22} />
          {sel.length === 0 ? "Escolha ao menos uma" : `Jogar ${totalAnos} anos`}
        </button>
        {aoCancelar && (
          <button type="button" onClick={aoCancelar} className="botao botao-texto">
            Cancelar
          </button>
        )}
      </div>
      {temProgresso && (
        <p className="mt-3 text-xs text-texto-3">Começar um jogo novo apaga as escolhas salvas neste módulo.</p>
      )}
    </div>
  );
}
