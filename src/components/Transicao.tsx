"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// Transição entre telas: a caixa de som surge no meio da tela, toca por um instante enquanto a
// página nova carrega por trás, e some. Vale para todo link interno que troca de página e para
// as navegações feitas por código (navegar()). Mudar só o "?ano=" na mesma tela não dispara.

const EVENTO = "restaum:transicao";
const MIN_TOCANDO_MS = 750; // a caixa fica pelo menos isso, mesmo se a página carregar antes
const SAIDA_MS = 450;

const NOMES_MODULO: Record<string, string> = { internacionais: "Gringas", brasileiras: "Brasileiras" };

/** Texto da transição conforme o destino. */
function rotulo(caminho: string): string {
  const [modulo, tela] = caminho.split("/").filter(Boolean);
  if (!modulo) return "Abrindo o Resta Um";
  if (modulo === "privacidade") return "Privacidade";
  if (tela === "jogar") return "Preparando o jogo";
  if (tela === "mata-mata") return "Montando o mata-mata";
  if (tela === "rankings") return "Somando os votos";
  if (tela === "escolhas") return "Juntando suas escolhas";
  return NOMES_MODULO[modulo] ? `Tocando as ${NOMES_MODULO[modulo]}` : "Carregando";
}

// Se há transição na tela (a contagem do jogo espera ela sumir para começar).
let ativa = false;
const ouvintes = new Set<() => void>();
function marcarAtiva(v: boolean) {
  ativa = v;
  for (const o of ouvintes) o();
}
export function useTransicaoAtiva(): boolean {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    () => ativa,
    () => false,
  );
}

const poucoMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Navega com a transição (para trocas de tela feitas por código). */
export function navegar(router: ReturnType<typeof useRouter>, href: string) {
  if (poucoMovimento()) router.push(href);
  else window.dispatchEvent(new CustomEvent<string>(EVENTO, { detail: href }));
}

/** A transição em si (fica montada no layout). */
export function Transicao() {
  const router = useRouter();
  const caminho = usePathname();
  const [destino, setDestino] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const inicio = useRef(0);
  const origem = useRef("");

  useEffect(() => {
    const comecar = (href: string) => {
      inicio.current = performance.now();
      origem.current = location.pathname;
      marcarAtiva(true);
      setSaindo(false);
      setDestino(href);
      router.prefetch(href);
      // a caixa aparece antes de a página trocar por trás
      window.setTimeout(() => router.push(href), 180);
    };
    const aoPedir = (e: Event) => comecar((e as CustomEvent<string>).detail);

    // links internos: qualquer <a> do site que troque de página
    const aoClicar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      if (url.pathname === location.pathname) return; // mesma tela (só muda ?ano= ou #)
      if (poucoMovimento()) return;
      e.preventDefault();
      comecar(url.pathname + url.search);
    };

    window.addEventListener(EVENTO, aoPedir);
    document.addEventListener("click", aoClicar, true);
    return () => {
      window.removeEventListener(EVENTO, aoPedir);
      document.removeEventListener("click", aoClicar, true);
    };
  }, [router]);

  // a tela mudou (mesmo que o destino tenha redirecionado, como "/"): termina de tocar e some
  useEffect(() => {
    if (!destino) return;
    const chegou = caminho !== origem.current;
    const resta = Math.max(0, MIN_TOCANDO_MS - (performance.now() - inicio.current));
    const sair = window.setTimeout(() => setSaindo(true), chegou ? resta : 3000);
    return () => clearTimeout(sair);
  }, [caminho, destino]);

  useEffect(() => {
    if (!saindo) return;
    // a contagem do jogo pode começar enquanto a caixa some
    marcarAtiva(false);
    const fim = window.setTimeout(() => {
      setDestino(null);
      setSaindo(false);
    }, SAIDA_MS);
    return () => clearTimeout(fim);
  }, [saindo]);

  if (!destino) return null;
  return (
    <div
      className={`transicao fixed inset-0 z-[80] flex flex-col items-center justify-center bg-fundo/90 ${saindo ? "transicao-sair" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="transicao-caixa relative flex h-48 w-48 items-center justify-center">
        <span className="transicao-onda" />
        <span className="transicao-onda transicao-onda-2" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={160} height={160} className="transicao-falante relative h-40 w-40" />
      </div>
      <div className="transicao-eq mt-7 flex h-5 items-end gap-1.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ animationDelay: `${i * 110}ms` }} />
        ))}
      </div>
      <p className="transicao-texto mt-4 text-sm font-medium uppercase tracking-[0.2em] text-texto-2">
        {rotulo(destino.split("?")[0])}
      </p>
    </div>
  );
}
