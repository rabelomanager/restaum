"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getModulo, musicasPorAno, type Musica } from "@/lib/catalogo";
import { nomeGenero } from "@/lib/generos";
import { carregarFaixa, pararPrevia } from "@/lib/faixa";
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
import { BotaoFechar, Discos } from "./Moldura";

export function Jogo({ modulo, anoInicial }: { modulo: string; anoInicial: number | null }) {
  const router = useRouter();
  const porAno = useMemo(() => musicasPorAno(getModulo(modulo)!), [modulo]);
  const anos = useMemo(() => [...porAno.keys()], [porAno]);

  const [ano, setAno] = useState<number>(anoInicial && porAno.has(anoInicial) ? anoInicial : anos[0]);
  const [escolhaDoAno, setEscolhaDoAno] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ escolhida: string; totais: Totais | null } | null>(null);
  const [rapido, setRapido] = useState(false);
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [decadas, setDecadas] = useState<number[] | null>(null);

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
    return () => pararPrevia();
  }, [ano, modulo, proximo, porAno]);

  function irPara(a: number | null) {
    pararPrevia();
    if (a === null) {
      router.push(`/${modulo}/mata-mata`);
      return;
    }
    setAno(a);
    window.scrollTo({ top: 0 });
  }

  async function salvar(m: Musica) {
    pararPrevia();
    const p = salvarEscolha(modulo, ano, m.id, proximo);
    setEscolhas({ ...p.escolhas });
    setEscolhaDoAno(m.id);
    const envio = votar(modulo, ano, m.id);
    if (rapido) {
      irPara(proximo);
      return;
    }
    setResultado({ escolhida: m.id, totais: null });
    await envio;
    const totais = await totaisDoAno(modulo, ano);
    setResultado({ escolhida: m.id, totais });
  }

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden pb-28">
      <Discos />
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 pt-4">
        <button
          type="button"
          onClick={() => {
            setRapido(!rapido);
            gravarPreferencia("modoRapido", !rapido);
          }}
          className="flex items-center gap-2 rounded-full border border-ouro/70 px-3 pb-1.5 pt-2 text-base text-texto"
          aria-pressed={rapido}
          title="No modo rápido você pula a tela de resultado e vai direto para o próximo ano"
        >
          <span className={`relative h-5 w-9 rounded-full transition ${rapido ? "bg-ouro" : "bg-white/25"}`}>
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-black transition-all ${rapido ? "left-[18px]" : "left-0.5"}`} />
          </span>
          Modo rápido
        </button>
        <div className="text-center">
          <h1 className="titulo-ouro text-5xl font-extrabold leading-none sm:text-6xl">{ano}</h1>
          <p className="mt-1 text-sm text-texto/60">
            {feitos}/{anosJogo.length} anos salvos
          </p>
        </div>
        <BotaoFechar href={`/${modulo}`} />
      </header>

      {!resultado ? (
        <ul className="relative z-10 mx-auto mt-5 grid w-full max-w-6xl grid-cols-2 gap-3 px-4 sm:grid-cols-3 lg:grid-cols-5">
          {musicas.map((m) => (
            <li key={m.id} className="flex flex-col gap-2">
              <div
                className={`rounded-md border-[5px] p-0.5 transition ${
                  escolhaDoAno === m.id ? "border-ouro shadow-[0_0_24px_rgba(252,196,25,.45)]" : "border-[#f3ecdc]"
                }`}
              >
                <Capa musica={m} />
              </div>
              <div className="flex flex-1 flex-col items-center gap-1 rounded-md border border-white/40 bg-black/60 px-2 pb-2 pt-2 text-center">
                <p className="text-lg leading-tight text-[#f7d58b]">{m.titulo}</p>
                <p className="text-sm leading-tight text-texto/85">{m.artista}</p>
                <p className="text-xs text-texto/45">{nomeGenero(m.genero)}</p>
                <button type="button" onClick={() => salvar(m)} className="btn btn-ouro mt-auto w-24 py-1.5 text-lg">
                  {escolhaDoAno === m.id ? "Salva ✓" : "Salvar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Resultado
          musicas={musicas}
          escolhida={resultado.escolhida}
          totais={resultado.totais}
          ano={ano}
          aoAvancar={() => irPara(proximo)}
          ultimo={proximo === null}
        />
      )}

      <footer className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-t from-black via-black/80 to-transparent px-4 pb-4 pt-8">
        <button type="button" onClick={() => anterior && irPara(anterior)} disabled={!anterior} className="btn rounded-full px-4 text-lg">
          ← Ano anterior
        </button>
        {!resultado && escolhaDoAno && (
          <button type="button" onClick={() => irPara(proximo)} className="btn rounded-full px-4 text-lg">
            {proximo ? "Próximo ano →" : "Ir ao mata-mata →"}
          </button>
        )}
      </footer>
    </main>
  );
}

function Resultado({
  musicas,
  escolhida,
  totais,
  ano,
  aoAvancar,
  ultimo,
}: {
  musicas: Musica[];
  escolhida: string;
  totais: Totais | null;
  ano: number;
  aoAvancar: () => void;
  ultimo: boolean;
}) {
  const total = totais ? Object.values(totais).reduce((a, b) => a + b, 0) : 0;
  const ordenadas = [...musicas].sort((a, b) => (totais?.[b.id] ?? 0) - (totais?.[a.id] ?? 0));
  const m = musicas.find((x) => x.id === escolhida)!;

  return (
    <section className="relative z-10 mx-auto mt-6 flex w-full max-w-2xl flex-col items-center gap-4 px-4">
      <p className="text-xl text-texto/70">Você salvou</p>
      <div className="w-44">
        <Capa musica={m} />
      </div>
      <p className="titulo-ouro text-center text-3xl font-extrabold">{m.titulo}</p>
      <p className="-mt-3 text-lg text-texto/80">{m.artista}</p>

      <div className="w-full rounded-md border border-white/20 bg-black/60 p-4">
        <p className="mb-3 text-center text-lg text-texto/70">
          {modoOnline ? `Como o Brasil votou em ${ano}` : "Modo local — o placar geral aparece quando o Supabase estiver conectado"}
        </p>
        {!totais ? (
          <p className="text-center text-texto/50">Carregando…</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {ordenadas.map((x) => {
              const v = totais[x.id] ?? 0;
              const pct = total ? Math.round((v / total) * 1000) / 10 : 0;
              return (
                <li key={x.id} className="relative overflow-hidden rounded border border-white/10 px-3 pb-1 pt-1.5">
                  <span
                    className={`absolute inset-y-0 left-0 ${x.id === escolhida ? "bg-ouro/40" : "bg-white/10"}`}
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative flex justify-between gap-2 text-lg">
                    <span className="truncate">
                      {x.titulo} <span className="text-texto/50">— {x.artista}</span>
                    </span>
                    <span className="shrink-0 text-ouro">{pct}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {totais && <p className="mt-2 text-center text-sm text-texto/45">{total} voto(s)</p>}
      </div>

      <button type="button" onClick={aoAvancar} className="btn btn-ouro w-full max-w-xs">
        {ultimo ? "Ir ao mata-mata" : "Próximo ano"}
      </button>
    </section>
  );
}
