"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import { nomeGenero } from "@/lib/generos";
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
import { CartaoIndicacao, LevePraCasa } from "./Indicacoes";
import { navegar, useTransicaoAtiva } from "./Transicao";
import { Icone } from "./Icone";

const TOCA_S = 10; // segundos de áudio que cada música toca na revelação
const PAUSA_MS = 700; // silêncio antes da próxima
const PAUSA_ANO_S = 5; // pausa entre um ano e outro, com uma indicação
const PULAR_DEPOIS_S = 2; // a partir daí dá para pular a pausa
const FADE_MS = 250; // a música que sai abaixa nesse tempo (encerrarPrevia)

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
  // pausa de 5 s entre anos (com indicação da Amazon); "vezes" alterna o que aparece
  const [pausa, setPausa] = useState<{ para: number; resta: number } | null>(null);
  const vezesPausa = useRef(0);
  // Revelação: no modo normal as músicas aparecem uma por vez, já tocando.
  const [contagem, setContagem] = useState<number | null>(null);
  const [revelados, setRevelados] = useState(0);
  const [revelando, setRevelando] = useState(false);
  const [semAutoplay, setSemAutoplay] = useState(false);
  // revelação cuja música não tem prévia nenhuma: segue sem esperar o som
  const [semPrevia, setSemPrevia] = useState(0);
  const player = usePlayer();
  const primeiraVez = useRef(true);

  // Só os anos das décadas que o jogador escolheu ao começar.
  const anosJogo = useMemo(() => anosSelecionados(anos, decadas), [anos, decadas]);
  const feitos = anosJogo.filter((a) => escolhas[a]).length;
  const musicas = useMemo(() => porAno.get(ano) ?? [], [porAno, ano]);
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
    setSemPrevia(0);
    const total = porAno.get(ano)?.length ?? 0;
    if (lerPreferencia("modoRapido", false) || p.escolhas[ano]) {
      // modo rápido ou ano já escolhido: tudo de uma vez, sem tocar
      setRevelados(total);
      setRevelando(false);
      setContagem(null);
    } else {
      setRevelando(true);
      setRevelados(primeiraVez.current ? 0 : 1);
      setContagem(primeiraVez.current ? 3 : null);
    }
    primeiraVez.current = false;
    // já deixa as duas primeiras prontas para tocar
    for (const m of (porAno.get(ano) ?? []).slice(0, 2)) preCarregar(m);
    /* eslint-enable react-hooks/set-state-in-effect */
    definirAnoAtual(modulo, ano);
    window.history.replaceState(null, "", `/${modulo}/jogar?ano=${ano}`);
    // adianta só as primeiras do próximo ano (muitas de uma vez esbarram no limite do Deezer)
    if (proximo) for (const m of (porAno.get(proximo) ?? []).slice(0, 3)) carregarFaixa(m);
  }, [ano, modulo, proximo, porAno]);

  // contagem regressiva antes do primeiro ano (espera a transição de tela sumir)
  const transicaoAtiva = useTransicaoAtiva();
  useEffect(() => {
    if (contagem === null || transicaoAtiva) return;
    const t = setTimeout(() => {
      if (contagem <= 1) {
        setContagem(null);
        setRevelados(1);
      } else setContagem(contagem - 1);
    }, 900);
    return () => clearTimeout(t);
  }, [contagem, transicaoAtiva]);

  // cada música toca 10 s de áudio de verdade (carregamento lento não conta), para,
  // e 0,7 s depois aparece a próxima
  useEffect(() => {
    if (!revelando || contagem !== null || revelados === 0) return;
    const atual = musicas[revelados - 1];
    if (!atual) return;
    let pausa: number | undefined;
    let feito = false;
    const seguir = () => {
      if (feito) return;
      feito = true;
      cancelar();
      clearTimeout(seguranca);
      encerrarPrevia(atual.id);
      if (revelados < musicas.length) pausa = window.setTimeout(() => setRevelados((r) => r + 1), FADE_MS + PAUSA_MS);
      else setRevelando(false);
    };
    const cancelar = quandoTocar(atual.id, TOCA_S, seguir);
    // sem prévia: segue logo; e o jogo nunca fica preso numa música que não carrega
    const seguranca = window.setTimeout(seguir, semPrevia === revelados ? 2500 : 30_000);
    return () => {
      feito = true;
      cancelar();
      clearTimeout(seguranca);
      clearTimeout(pausa);
    };
  }, [revelando, contagem, revelados, musicas, semPrevia]);

  // botão "próxima" do player: na revelação, revela e toca a seguinte na hora;
  // com todas à mostra, toca a seguinte da lista
  const atualId = player.musica?.id;
  useEffect(() => {
    if (contagem !== null || resultado) return;
    let acao: (() => void) | null = null;
    if (revelando && revelados < musicas.length) acao = () => setRevelados((r) => Math.min(r + 1, musicas.length));
    else {
      const i = musicas.findIndex((m) => m.id === atualId);
      const proxima = i >= 0 && i + 1 < revelados ? musicas[i + 1] : undefined;
      if (proxima) acao = () => void carregarFaixa(proxima).then((f) => tocarPrevia(proxima, f));
    }
    return definirProxima(acao);
  }, [contagem, resultado, revelando, revelados, musicas, atualId]);

  // sair da partida fecha o player
  useEffect(() => () => fecharPlayer(), []);

  // toca a música que acabou de aparecer e já baixa a próxima
  useEffect(() => {
    if (!revelando || revelados === 0) return;
    const atual = musicas[revelados - 1];
    const n = revelados;
    let vivo = true;
    if (atual)
      carregarFaixa(atual).then((faixa) => {
        if (!vivo) return;
        tocarPrevia(atual, faixa).then((ok) => {
          if (!vivo) return;
          // sem prévia de jeito nenhum não é "som bloqueado"
          if (!ok && !temPrevia(atual.id)) setSemPrevia(n);
          else setSemAutoplay(!ok);
        });
      });
    // as duas próximas ficam carregadas; na última, a primeira do próximo ano
    for (const m of musicas.slice(revelados, revelados + 2)) preCarregar(m);
    if (revelados >= musicas.length - 1 && proximo) {
      const primeira = porAno.get(proximo)?.[0];
      if (primeira) preCarregar(primeira);
    }
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reage só a uma nova revelação
  }, [revelados, revelando]);

  function mostrarTodas() {
    setContagem(null);
    setRevelando(false);
    setRevelados(musicas.length);
  }

  /** Avança para o próximo ano passando pela pausa (fora do modo rápido e antes do mata-mata). */
  function avancar() {
    if (rapido || proximo === null) return irPara(proximo);
    vezesPausa.current += 1;
    setPausa({ para: proximo, resta: PAUSA_ANO_S });
  }

  // contagem da pausa; no fim, vai para o ano seguinte
  useEffect(() => {
    if (!pausa) return;
    if (pausa.resta <= 0) {
      const para = pausa.para;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fim da pausa
      setPausa(null);
      irPara(para);
      return;
    }
    const t = window.setTimeout(() => setPausa((p) => (p ? { ...p, resta: p.resta - 1 } : p)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- irPara é recriada a cada render
  }, [pausa]);

  function irPara(a: number | null) {
    pausarPrevia();
    if (a === null) {
      navegar(router, `/${modulo}/mata-mata`);
      return;
    }
    // o resultado é do ano atual; some antes de trocar o ano
    setResultado(null);
    setAno(a);
    window.scrollTo({ top: 0 });
  }

  async function salvar(m: Musica) {
    // no resultado, a música salva toca (no modo rápido vai direto para o próximo ano, em silêncio)
    if (rapido) pausarPrevia();
    else carregarFaixa(m).then((f) => tocarPrevia(m, f));
    setRevelando(false);
    setRevelados(musicas.length);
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
    // só atualiza se a pessoa ainda estiver no resultado desta escolha (pode já ter avançado)
    setResultado((r) => (r && r.escolhida === m.id ? { escolhida: m.id, totais } : r));
  }

  return (
    <main className="flex flex-1 flex-col pb-32">
      {pausa && (
        <div
          className="aparecer fixed inset-0 z-[65] flex flex-col items-center justify-center gap-6 bg-fundo/95 px-4"
          role="dialog"
          aria-label={`Indo para ${pausa.para}`}
        >
          <div className="text-center">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-texto-3">Próximo ano</p>
            <p className="mt-1 text-7xl font-extrabold tabular-nums tracking-tight">{pausa.para}</p>
          </div>
          <CartaoIndicacao
            salva={musicas.find((m) => m.id === escolhaDoAno) ?? null}
            vez={vezesPausa.current}
          />
          <div className="flex flex-col items-center gap-2">
            <div className="progresso h-1 w-40">
              <span style={{ width: `${((PAUSA_ANO_S - pausa.resta) / PAUSA_ANO_S) * 100}%`, transition: "width 1s linear" }} />
            </div>
            {pausa.resta <= PAUSA_ANO_S - PULAR_DEPOIS_S ? (
              <button type="button" onClick={() => setPausa({ ...pausa, resta: 0 })} className="botao botao-texto h-9 text-sm">
                Pular <Icone nome="skip_next" tamanho={18} />
              </button>
            ) : (
              <p className="h-9 text-sm leading-9 text-texto-3 tabular-nums">Pular em {pausa.resta - (PAUSA_ANO_S - PULAR_DEPOIS_S)}</p>
            )}
            <span className="text-[11px] text-texto-3">Indicação · link de associado Amazon</span>
          </div>
        </div>
      )}
      {contagem !== null && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-fundo/90 backdrop-blur-md" role="dialog" aria-label="Contagem regressiva">
          <Link
            href={`/${modulo}`}
            onClick={() => setContagem(null)}
            className="botao-icone absolute left-3 top-3 sm:left-6 sm:top-5"
            aria-label="Sair do jogo"
          >
            <Icone nome="close" />
          </Link>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-texto-3">Prepare os ouvidos</p>
          <p key={contagem} className="contagem-num mt-2 text-[9rem] font-extrabold leading-none tabular-nums">
            {contagem}
          </p>
          <p className="mt-2 text-texto-2">Começando em {ano}</p>
          <button type="button" onClick={() => { setContagem(null); setRevelados(1); }} className="botao botao-texto mt-6">
            Pular
          </button>
        </div>
      )}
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
              onClick={avancar}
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
              if (!rapido) {
                pausarPrevia();
                mostrarTodas();
              }
            }}
            className="flex items-center gap-2 rounded-full py-1.5 pl-2 pr-1 text-sm text-texto-2 hover:text-texto"
            title="Modo rápido: mostra as 10 músicas de uma vez, sem tocar, e pula a tela de resultado"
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-texto-2">
              Ouça as prévias e <strong className="font-semibold text-texto">salve só uma</strong> música lançada em {ano}.
            </p>
            {revelando && revelados < musicas.length && (
              <button type="button" onClick={mostrarTodas} className="botao botao-texto h-9 text-sm">
                Mostrar todas
              </button>
            )}
          </div>
          {revelando && revelados > 0 && revelados < musicas.length && (
            <div className="mb-4 flex items-center gap-3 text-xs text-texto-3" aria-live="polite">
              <span className="tabular-nums">
                {revelados} de {musicas.length}
              </span>
              <div className="progresso h-1 flex-1">
                <span
                  style={{
                    width: `${player.musica?.id === musicas[revelados - 1]?.id ? Math.min(1, (player.progresso * player.duracao) / TOCA_S) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          )}
          {semAutoplay && revelando && (
            <button
              type="button"
              onClick={() => {
                const atual = musicas[revelados - 1];
                if (atual) carregarFaixa(atual).then((f) => tocarPrevia(atual, f).then((ok) => setSemAutoplay(!ok)));
              }}
              className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-roxo px-4 py-3 text-left text-sm font-medium text-white"
            >
              <Icone nome="play_arrow" cheio tamanho={24} />
              O navegador segurou o som. Toque aqui para ouvir.
            </button>
          )}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {musicas.map((m, i) =>
              i < revelados ? (
                <CartaoMusica
                  key={m.id}
                  musica={m}
                  posicao={i + 1}
                  salva={escolhaDoAno === m.id}
                  nova={revelando && i === revelados - 1}
                  aoSalvar={() => salvar(m)}
                />
              ) : (
                <li key={m.id} className="cartao flex flex-col p-2.5 sm:p-3" aria-label={`Música ${i + 1}, ainda escondida`}>
                  <div className="flex aspect-square items-center justify-center rounded-[12px] bg-sup-2 text-5xl font-extrabold text-texto-3/40">
                    ?
                  </div>
                  <p className="pt-3 text-[13px] text-texto-3 tabular-nums">#{i + 1}</p>
                </li>
              ),
            )}
          </ul>
        </section>
      ) : (
        <Resultado
          musicas={musicas}
          escolhida={resultado.escolhida}
          totais={resultado.totais}
          ano={ano}
          aoAvancar={avancar}
          aoTrocar={() => setResultado(null)}
          ultimo={proximo === null}
        />
      )}
    </main>
  );
}

function CartaoMusica({
  musica,
  posicao,
  salva,
  nova = false,
  aoSalvar,
}: {
  musica: Musica;
  posicao: number;
  salva: boolean;
  nova?: boolean;
  aoSalvar: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  // no celular a música nova pode estar abaixo da tela: rola até ela
  useEffect(() => {
    if (nova) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [nova]);
  return (
    <li
      ref={ref}
      className={`cartao flex scroll-mb-28 scroll-mt-24 flex-col p-2.5 transition-colors sm:p-3 ${
        salva ? "bg-sup-2 ring-2 ring-roxo" : nova ? "aparecer bg-sup-2 ring-1 ring-eletrico/60" : "hover:bg-sup-2"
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
  const m = musicas.find((x) => x.id === escolhida);
  if (!m) return null;

  return (
    <section className="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-1 gap-4 px-4 pt-5 sm:gap-6 sm:pt-8 md:grid-cols-[280px_minmax(0,1fr)]">
      <div className="cartao min-w-0 self-start p-4">
        <p className="mb-3 text-sm text-texto-3">Você salvou de {ano}</p>
        {/* no celular a capa fica pequena ao lado do nome; a partir do tablet, grande em cima */}
        <div className="flex items-center gap-4 md:block">
          <Capa musica={m} className="w-28! md:w-full!" />
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight md:mt-3 md:text-xl">{m.titulo}</p>
            <p className="text-texto-2">{m.artista}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={aoAvancar} className="botao botao-cheio w-full">
            {ultimo ? "Ir ao mata-mata" : "Próximo ano"} <Icone nome="arrow_forward" tamanho={20} />
          </button>
          <button type="button" onClick={aoTrocar} className="botao botao-texto w-full">
            Trocar escolha
          </button>
        </div>
        <div className="mt-4">
          <LevePraCasa musica={m} />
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
