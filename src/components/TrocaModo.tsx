"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

// Troca de modo (Gringas / Brasileiras) com uma vinheta: a caixa de som entra no meio da tela,
// toca por um instante enquanto a página nova carrega por trás, e sai.

const EVENTO = "restaum:trocar-modo";
const MIN_TOCANDO_MS = 900; // a caixa toca pelo menos isso, mesmo se a página carregar antes
const SAIDA_MS = 380;

type Pedido = { href: string; nome: string };

/** Link de modo que dispara a vinheta em vez de trocar de página direto. */
export function LinkModo({
  href,
  nome,
  ativo,
  className,
  children,
}: {
  href: string;
  nome: string;
  ativo: boolean;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={ativo ? "page" : undefined}
      className={className}
      onClick={(e) => {
        // nova aba, modo atual ou quem prefere menos movimento: comportamento normal
        if (ativo || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        window.dispatchEvent(new CustomEvent<Pedido>(EVENTO, { detail: { href, nome } }));
      }}
    >
      {children}
    </Link>
  );
}

/** A vinheta em si (fica montada no layout). */
export function CortinaModo() {
  const router = useRouter();
  const caminho = usePathname();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [saindo, setSaindo] = useState(false);
  const inicio = useRef(0);

  useEffect(() => {
    const aoPedir = (e: Event) => {
      const p = (e as CustomEvent<Pedido>).detail;
      inicio.current = performance.now();
      setSaindo(false);
      setPedido(p);
      router.prefetch(p.href);
      // dá tempo da caixa entrar antes de trocar a página por trás
      window.setTimeout(() => router.push(p.href), 260);
    };
    window.addEventListener(EVENTO, aoPedir);
    return () => window.removeEventListener(EVENTO, aoPedir);
  }, [router]);

  // a página nova chegou: termina de tocar e sai
  useEffect(() => {
    if (!pedido) return;
    const chegou = caminho === pedido.href;
    const resta = Math.max(0, MIN_TOCANDO_MS - (performance.now() - inicio.current));
    const sair = window.setTimeout(() => setSaindo(true), chegou ? resta : 3000);
    return () => clearTimeout(sair);
  }, [caminho, pedido]);

  useEffect(() => {
    if (!saindo) return;
    const fim = window.setTimeout(() => {
      setPedido(null);
      setSaindo(false);
    }, SAIDA_MS);
    return () => clearTimeout(fim);
  }, [saindo]);

  if (!pedido) return null;
  return (
    <div
      className={`cortina fixed inset-0 z-[80] flex flex-col items-center justify-center bg-fundo/85 backdrop-blur-md ${saindo ? "cortina-sair" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="cortina-caixa relative flex h-52 w-52 items-center justify-center">
        <span className="cortina-onda" />
        <span className="cortina-onda cortina-onda-2" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={176} height={176} className="cortina-falante relative h-44 w-44" />
      </div>
      <div className="cortina-eq mt-8 flex h-6 items-end gap-1.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
      <p className="mt-4 text-sm font-medium uppercase tracking-[0.2em] text-texto-2">Tocando as {pedido.nome}</p>
    </div>
  );
}
