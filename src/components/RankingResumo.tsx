"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Musica } from "@/lib/tipos";
import { modoOnline, totaisDoModulo, type Totais } from "@/lib/votos";
import { Capa } from "./Capa";
import { Icone } from "./Icone";

/** Top 5 das músicas mais salvas do módulo, na página inicial. */
export function RankingResumo({ modulo, musicas }: { modulo: string; musicas: Musica[] }) {
  const [totais, setTotais] = useState<Totais | null>(null);
  const porId = useMemo(() => new Map(musicas.map((m) => [m.id, m])), [musicas]);

  useEffect(() => {
    totaisDoModulo(modulo).then(setTotais);
  }, [modulo]);

  const top = totais
    ? Object.entries(totais)
        .filter(([id]) => porId.has(id))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id, votos]) => ({ m: porId.get(id)!, votos }))
    : null;

  return (
    <section className="mt-12" aria-labelledby="titulo-top">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="titulo-top" className="flex items-center gap-2 text-lg font-semibold">
            <Icone nome="leaderboard" tamanho={20} className="text-texto-2" /> Mais salvas até agora
          </h2>
          <p className="text-sm text-texto-3">
            {modoOnline ? "As escolhas de todo mundo que jogou." : "Só as escolhas deste aparelho."}
          </p>
        </div>
        <Link href={`/${modulo}/rankings`} className="botao botao-texto h-9 text-sm">
          Ver rankings <Icone nome="arrow_forward" tamanho={18} />
        </Link>
      </div>

      {!top ? (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-sup-1" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <p className="cartao mt-3 p-5 text-sm text-texto-2">Ninguém votou ainda. Jogue e coloque a primeira música no ranking.</p>
      ) : (
        <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
          {top.map(({ m, votos }, i) => (
            <li key={m.id} className="cartao flex items-center gap-3 p-2.5 sm:flex-col sm:items-start">
              <div className="flex items-center gap-3 sm:w-full">
                <span className="w-5 text-center text-lg font-extrabold tabular-nums text-texto-3">{i + 1}</span>
                <Capa musica={m} tamanho="sm" comPlay={false} />
              </div>
              <div className="min-w-0 flex-1 sm:w-full">
                <p className="truncate text-sm font-semibold">{m.titulo}</p>
                <p className="truncate text-xs text-texto-3">
                  {m.artista} · {m.ano}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-texto-2">{votos} voto(s)</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
