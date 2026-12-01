"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getModulo, getMusica, musicasPorAno, type Musica } from "@/lib/catalogo";
import { nomeGenero } from "@/lib/generos";
import { anosSelecionados, lerProgresso } from "@/lib/progresso";
import { iniciarExportacaoSpotify, spotifyConfigurado } from "@/lib/spotify";
import { Capa } from "./Capa";
import { BotaoFechar, Discos } from "./Moldura";

export function Escolhas({ modulo }: { modulo: string }) {
  const mod = getModulo(modulo)!;
  const todosAnos = useMemo(() => [...musicasPorAno(mod).keys()], [mod]);
  const [escolhas, setEscolhas] = useState<Musica[] | null>(null);
  const [decadas, setDecadas] = useState<number[] | null>(null);
  const anos = anosSelecionados(todosAnos, decadas);

  useEffect(() => {
    const p = lerProgresso(modulo);
    /* eslint-disable react-hooks/set-state-in-effect -- lê localStorage */
    setDecadas(p.decadas ?? null);
    setEscolhas(
      Object.entries(p.escolhas)
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([, id]) => getMusica(id))
        .filter((m): m is Musica => Boolean(m)),
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [modulo]);

  if (!escolhas) return null;

  return (
    <main className="relative flex flex-1 flex-col items-center overflow-hidden px-4 pb-16">
      <Discos />
      <div className="relative z-10 flex w-full max-w-4xl justify-end pt-4">
        <BotaoFechar href={`/${modulo}`} />
      </div>
      <h1 className="titulo-ouro relative z-10 text-center text-[clamp(2.4rem,7vw,4.5rem)] font-extrabold leading-none">SUAS ESCOLHAS</h1>
      <p className="relative z-10 mt-2 text-lg text-texto/70">
        {mod.nome} · {escolhas.length}/{anos.length} anos
      </p>

      {escolhas.length === 0 ? (
        <div className="relative z-10 mt-6 text-center">
          <p className="text-xl text-texto/70">Você ainda não salvou nenhuma música.</p>
          <Link href={`/${modulo}/jogar`} className="btn btn-ouro mx-auto mt-4 w-60">
            Começar
          </Link>
        </div>
      ) : (
        <>
          <ExportarPlaylist modulo={modulo} nomeModulo={mod.nome} musicas={escolhas} />
          <ul className="relative z-10 mt-6 grid w-full max-w-4xl grid-cols-1 gap-2 sm:grid-cols-2">
            {escolhas.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-md border border-white/15 bg-black/55 p-2">
                <Capa musica={m} tamanho="sm" comPlay={false} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg leading-tight text-[#f7d58b]">{m.titulo}</p>
                  <p className="truncate font-sans text-sm tracking-normal text-texto/70">
                    {m.artista} · {nomeGenero(m.genero)}
                  </p>
                </div>
                <Link href={`/${modulo}/jogar?ano=${m.ano}`} className="text-xl text-ouro hover:underline" title="Trocar a escolha deste ano">
                  {m.ano}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function ExportarPlaylist({ modulo, nomeModulo, musicas }: { modulo: string; nomeModulo: string; musicas: Musica[] }) {
  const [estadoYt, setEstadoYt] = useState<"ocioso" | "buscando" | "sem-chave" | "pronto" | "erro">("ocioso");
  const [linksYt, setLinksYt] = useState<string[]>([]);
  const [copiado, setCopiado] = useState(false);

  const nome = `Resta Um — ${nomeModulo}`;
  const lista = musicas.map((m) => ({ titulo: m.titulo, artista: m.artista }));

  async function youtube() {
    setEstadoYt("buscando");
    try {
      const r = await fetch("/api/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ musicas: lista }),
      });
      if (r.status === 501) return setEstadoYt("sem-chave");
      if (!r.ok) return setEstadoYt("erro");
      const { ids } = (await r.json()) as { ids: (string | null)[] };
      const validos = ids.filter((x): x is string => Boolean(x));
      // O YouTube monta uma playlist temporária com até 50 vídeos por link.
      const links: string[] = [];
      for (let i = 0; i < validos.length; i += 50)
        links.push(`https://www.youtube.com/watch_videos?video_ids=${validos.slice(i, i + 50).join(",")}`);
      setLinksYt(links);
      setEstadoYt("pronto");
      if (links[0]) window.open(links[0], "_blank", "noopener");
    } catch {
      setEstadoYt("erro");
    }
  }

  async function copiar() {
    const texto = musicas.map((m) => `${m.ano} — ${m.titulo} — ${m.artista}`).join("\n");
    await navigator.clipboard.writeText(`${nome}\n\n${texto}`);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <section className="relative z-10 mt-6 w-full max-w-xl rounded-lg border border-ouro/40 bg-black/60 p-4">
      <h2 className="text-center text-2xl text-ouro">Criar playlist com suas escolhas</h2>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={!spotifyConfigurado}
          onClick={() =>
            iniciarExportacaoSpotify({
              nome,
              descricao: `Minhas músicas salvas no Resta Um (${musicas.length} anos).`,
              musicas: lista,
              voltarPara: `/${modulo}/escolhas`,
            })
          }
          className="btn border-[#1ed760] text-[#1ed760] hover:bg-[#1ed760]/10"
          title={spotifyConfigurado ? "Entrar no Spotify e criar a playlist" : "Spotify ainda não configurado"}
        >
          Spotify
        </button>
        <button
          type="button"
          onClick={youtube}
          disabled={estadoYt === "buscando"}
          className="btn border-[#ff3b3b] text-[#ff5c5c] hover:bg-[#ff3b3b]/10"
        >
          {estadoYt === "buscando" ? "Buscando vídeos…" : "YouTube"}
        </button>
      </div>

      {!spotifyConfigurado && (
        <p className="mt-2 text-center font-sans text-xs tracking-normal text-texto/45">Spotify: falta configurar o app (em breve).</p>
      )}
      {estadoYt === "pronto" && (
        <div className="mt-3 flex flex-col gap-1 text-center font-sans text-sm tracking-normal">
          {linksYt.length === 0 && <p className="text-texto/60">Não encontrei os vídeos.</p>}
          {linksYt.map((l, i) => (
            <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="text-ouro underline">
              Abrir playlist no YouTube {linksYt.length > 1 ? `(parte ${i + 1})` : ""}
            </a>
          ))}
          <p className="text-xs text-texto/45">Para guardar, use “Salvar” na playlist dentro do YouTube.</p>
        </div>
      )}
      {(estadoYt === "sem-chave" || estadoYt === "erro") && (
        <div className="mt-3 font-sans text-sm tracking-normal">
          <p className="text-center text-texto/60">
            {estadoYt === "sem-chave" ? "A busca automática no YouTube ainda não foi configurada." : "Não deu certo agora."} Abra
            cada música:
          </p>
          <ul className="mt-2 max-h-56 overflow-y-auto">
            {musicas.map((m) => (
              <li key={m.id}>
                <a
                  className="block truncate py-0.5 text-ouro hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.artista} ${m.titulo}`)}`}
                >
                  {m.ano} · {m.titulo} — {m.artista}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" onClick={copiar} className="mx-auto mt-3 block font-sans text-sm tracking-normal text-texto/60 underline hover:text-ouro">
        {copiado ? "Lista copiada!" : "Copiar lista em texto"}
      </button>
    </section>
  );
}
