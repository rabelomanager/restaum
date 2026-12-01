"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { anosDoModulo, getModulo } from "@/lib/catalogo";
import {
  anosSelecionados,
  decadasDosAnos,
  gravarMataMata,
  iniciarJogo,
  lerProgresso,
  type Progresso,
} from "@/lib/progresso";

function rotuloDecadas(decadas: number[] | null | undefined, todas: number[]): string {
  if (!decadas || decadas.length === 0 || decadas.length === todas.length) return "Todas as décadas";
  return [...decadas]
    .sort((a, b) => a - b)
    .map((d) => `${String(d).slice(2)}s`)
    .join(", ");
}

export function MenuModulo({ modulo }: { modulo: string }) {
  const router = useRouter();
  const todosAnos = anosDoModulo(getModulo(modulo)!);
  const todasDecadas = decadasDosAnos(todosAnos);
  const [prog, setProg] = useState<Progresso | null>(null);
  const [verAnos, setVerAnos] = useState(false);
  const [escolhendoDecadas, setEscolhendoDecadas] = useState(false);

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

  function comecar(decadas: number[]) {
    const lista = decadas.length === todasDecadas.length ? null : decadas;
    const primeiro = anosSelecionados(todosAnos, lista)[0];
    iniciarJogo(modulo, lista, primeiro);
    gravarMataMata(modulo, null);
    router.push(`/${modulo}/jogar?ano=${primeiro}`);
  }

  if (escolhendoDecadas) {
    return (
      <SeletorDecadas
        decadas={todasDecadas}
        anos={todosAnos}
        inicial={prog?.decadas ?? todasDecadas}
        temProgresso={feitos > 0}
        aoCancelar={() => setEscolhendoDecadas(false)}
        aoConfirmar={comecar}
      />
    );
  }

  return (
    <div className="relative z-10 mt-8 flex w-full max-w-[420px] flex-col gap-2.5 px-4">
      {feitos > 0 && !completo && (
        <Link href={`/${modulo}/jogar?ano=${anoContinuar}`} className="btn btn-ouro">
          Continuar <span className="text-base opacity-70">({anoContinuar})</span>
        </Link>
      )}
      {completo && (
        <Link href={`/${modulo}/mata-mata`} className="btn btn-ouro">
          Jogar o mata-mata
        </Link>
      )}
      <button type="button" onClick={() => setEscolhendoDecadas(true)} className={`btn ${feitos === 0 ? "btn-ouro" : ""}`}>
        {feitos === 0 ? "Começar" : "Novo jogo"}
      </button>
      {prog && feitos > 0 && (
        <p className="-mt-1 text-center text-sm text-texto/55">Jogando: {rotuloDecadas(prog.decadas, todasDecadas)}</p>
      )}
      <Link href={`/${modulo}/mata-mata`} className="btn">
        Resultado do mata-mata
      </Link>
      <button type="button" onClick={() => setVerAnos((v) => !v)} className="btn" aria-expanded={verAnos}>
        Pular para o ano
      </button>
      {verAnos && (
        <div className="grid grid-cols-5 gap-1.5 rounded-md border border-white/15 bg-black/50 p-2 sm:grid-cols-7">
          {anos.map((a) => (
            <Link
              key={a}
              href={`/${modulo}/jogar?ano=${a}`}
              className={`rounded pb-1 pt-1.5 text-center text-lg ${
                prog?.escolhas[a] ? "bg-ouro/90 text-black" : "border border-white/20 text-texto hover:border-ouro hover:text-ouro"
              }`}
            >
              {a}
            </Link>
          ))}
        </div>
      )}
      <Link href={`/${modulo}/rankings`} className="btn">
        Rankings
      </Link>
      <Link href={`/${modulo}/escolhas`} className="btn">
        Suas escolhas {prog && <span className="text-base text-texto/60">({feitos}/{anos.length})</span>}
      </Link>
    </div>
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
  aoCancelar: () => void;
  aoConfirmar: (decadas: number[]) => void;
}) {
  const [sel, setSel] = useState<number[]>(inicial);
  const todas = sel.length === decadas.length;
  const totalAnos = anosSelecionados(anos, sel).length;

  function alternar(d: number) {
    setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort((a, b) => a - b)));
  }

  return (
    <section className="relative z-10 mt-8 flex w-full max-w-[420px] flex-col gap-3 px-4" aria-labelledby="titulo-decadas">
      <h2 id="titulo-decadas" className="text-center text-3xl text-ouro">
        Quais décadas você quer jogar?
      </h2>
      <button
        type="button"
        onClick={() => setSel(todas ? [] : decadas)}
        aria-pressed={todas}
        className={`btn text-xl ${todas ? "btn-ouro" : ""}`}
      >
        {todas ? "✓ " : ""}Todas as décadas
      </button>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {decadas.map((d) => {
          const ativo = sel.includes(d);
          const n = anosSelecionados(anos, [d]).length;
          return (
            <button
              key={d}
              type="button"
              onClick={() => alternar(d)}
              aria-pressed={ativo}
              className={`flex flex-col items-center rounded-md border-[1.5px] pb-1.5 pt-2.5 transition ${
                ativo ? "border-ouro bg-ouro text-black" : "border-white/30 text-texto hover:border-ouro hover:text-ouro"
              }`}
            >
              <span className="text-3xl leading-none">Anos {String(d).slice(2)}</span>
              <span className={`text-sm ${ativo ? "text-black/70" : "text-texto/50"}`}>
                {d}–{d + n - 1}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => aoConfirmar(sel)} disabled={sel.length === 0} className="btn btn-ouro mt-1">
        {sel.length === 0 ? "Escolha ao menos uma" : `Jogar · ${totalAnos} anos`}
      </button>
      {temProgresso && (
        <p className="text-center font-sans text-xs tracking-normal text-texto/50">
          Começar um jogo novo apaga as escolhas salvas neste módulo.
        </p>
      )}
      <button type="button" onClick={aoCancelar} className="text-center text-lg text-texto/60 underline hover:text-ouro">
        Voltar
      </button>
    </section>
  );
}
