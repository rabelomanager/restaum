"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { concluirExportacaoSpotify, type ResultadoSpotify } from "@/lib/spotify";

export default function CallbackSpotify() {
  const [progresso, setProgresso] = useState<[number, number] | null>(null);
  const [resultado, setResultado] = useState<ResultadoSpotify | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const iniciou = useRef(false);

  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (!code) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setErro(params.get("error") === "access_denied" ? "Você cancelou o login no Spotify." : "Login no Spotify não concluído.");
      return;
    }
    // remove o código da barra de endereço (não fica no histórico nem em logs de referer)
    window.history.replaceState(null, "", "/spotify/callback");
    concluirExportacaoSpotify(code, params.get("state"), (f, t) => setProgresso([f, t]))
      .then(setResultado)
      .catch((e: Error) => setErro(e.message));
  }, []);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight">Spotify</h1>
      {erro && <p className="text-lg text-red-300">{erro}</p>}
      {!erro && !resultado && (
        <p className="text-lg text-texto-2">
          {progresso ? `Procurando músicas… ${progresso[0]}/${progresso[1]}` : "Conectando…"}
        </p>
      )}
      {resultado && (
        <>
          <p className="text-xl">
            Playlist criada com {resultado.encontradas} de {resultado.total} músicas.
          </p>
          <a href={resultado.url} target="_blank" rel="noopener noreferrer" className="botao botao-cheio">
            Abrir no Spotify
          </a>
        </>
      )}
      <Link href={resultado?.voltarPara ?? "/"} className="botao botao-texto">
        Voltar
      </Link>
    </main>
  );
}
