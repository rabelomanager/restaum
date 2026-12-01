"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { agruparPorAno, type Musica } from "@/lib/tipos";
import { nomeGenero } from "@/lib/generos";
import { anosSelecionados, lerProgresso } from "@/lib/progresso";
import { Capa } from "./Capa";
import { Icone } from "./Icone";
import { Prateleira } from "./Indicacoes";
import { CabecalhoTela } from "./CabecalhoTela";

export function Escolhas({ modulo, nome, musicas }: { modulo: string; nome: string; musicas: Musica[] }) {
  const todosAnos = useMemo(() => [...agruparPorAno(musicas).keys()], [musicas]);
  const porId = useMemo(() => new Map(musicas.map((m) => [m.id, m])), [musicas]);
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
        .map(([, id]) => porId.get(id))
        .filter((m): m is Musica => Boolean(m)),
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [modulo, porId]);

  if (!escolhas) return null;

  return (
    <main className="flex flex-1 flex-col pb-32">
      <CabecalhoTela voltar={`/${modulo}`} titulo="Suas escolhas" subtitulo={`${nome} · ${escolhas.length}/${anos.length} anos`} />

      <div className="mx-auto w-full max-w-5xl px-4">
        {escolhas.length === 0 ? (
          <div className="cartao mt-6 flex flex-col items-center p-8 text-center">
            <Icone nome="library_music" tamanho={40} className="text-texto-3" />
            <p className="mt-3 text-lg font-semibold">Você ainda não salvou nenhuma música.</p>
            <Link href={`/${modulo}`} className="botao botao-cheio mt-5">
              <Icone nome="play_arrow" cheio /> Começar
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1fr_340px]">
            <ul className="cartao divide-y divide-contorno/60 overflow-hidden">
              {escolhas.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Capa musica={m} tamanho="sm" comPlay={false} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{m.titulo}</p>
                    <p className="truncate text-[13px] text-texto-3">
                      {m.artista} · {nomeGenero(m.genero)}
                    </p>
                  </div>
                  <Link
                    href={`/${modulo}/jogar?ano=${m.ano}`}
                    className="rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums text-texto-2 hover:bg-sup-2 hover:text-texto"
                    title="Trocar a escolha deste ano"
                  >
                    {m.ano}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-4">
              <ExportarPlaylist nomeModulo={nome} musicas={escolhas} />
              <Prateleira variante="bloco" />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/** Texto de busca curto: título sem parênteses + artista principal (sem "feat."). */
function busca(m: Musica) {
  const titulo = m.titulo.replace(/\(.*?\)/g, " ").trim();
  const artista = m.artista.replace(/\b(feat\.?|featuring|part\.?)\b.*$/i, "").split(/\s*(?:&|,| e | x )\s*/i)[0];
  return `${titulo} ${artista}`.replace(/\s+/g, " ").trim();
}

function ExportarPlaylist({ nomeModulo, musicas }: { nomeModulo: string; musicas: Musica[] }) {
  const [estadoYt, setEstadoYt] = useState<"ocioso" | "buscando" | "sem-chave" | "pronto" | "erro">("ocioso");
  const [linksYt, setLinksYt] = useState<string[]>([]);
  const [verSpotify, setVerSpotify] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const nome = `Resta Um: ${nomeModulo}`;

  async function youtube() {
    setEstadoYt("buscando");
    try {
      const r = await fetch("/api/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: musicas.map((m) => m.id) }),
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
    const texto = musicas.map((m) => `${m.titulo} - ${m.artista}`).join("\n");
    await navigator.clipboard.writeText(`${nome}\n\n${texto}`);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <aside className="cartao p-5 lg:sticky lg:top-6">
      <div className="flex items-center gap-2">
        <Icone nome="queue_music" className="text-texto-2" />
        <h2 className="text-lg font-semibold">Criar playlist</h2>
      </div>
      <p className="mt-1 text-sm text-texto-3">Leve as {musicas.length} músicas que você salvou para o seu app de música.</p>

      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={youtube} disabled={estadoYt === "buscando"} className="botao botao-tonal w-full justify-start">
          <Icone nome="smart_display" tamanho={20} />
          {estadoYt === "buscando" ? "Buscando vídeos…" : "Tocar no YouTube"}
        </button>
        <button
          type="button"
          onClick={() => setVerSpotify((v) => !v)}
          aria-expanded={verSpotify}
          className="botao botao-tonal w-full justify-start"
        >
          <Icone nome="library_music" tamanho={20} /> Abrir no Spotify
          <Icone nome={verSpotify ? "expand_less" : "expand_more"} tamanho={20} className="ml-auto" />
        </button>
        <button type="button" onClick={copiar} className="botao botao-texto w-full justify-start">
          <Icone nome={copiado ? "check" : "content_copy"} tamanho={20} />
          {copiado ? "Lista copiada" : "Copiar lista em texto"}
        </button>
      </div>

      {verSpotify && (
        <div className="mt-4 text-sm">
          <p className="text-texto-3">Abra cada música no Spotify e use “Adicionar à playlist”. Não precisa entrar com a sua conta aqui.</p>
          <ul className="mt-2 max-h-72 overflow-y-auto rounded-[10px] bg-sup-2 p-1">
            {musicas.map((m) => (
              <li key={m.id}>
                <a
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-texto-2 hover:bg-sup-3 hover:text-texto"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://open.spotify.com/search/${encodeURIComponent(busca(m))}`}
                >
                  <span className="w-9 shrink-0 tabular-nums text-texto-3">{m.ano}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {m.titulo} <span className="text-texto-3">· {m.artista}</span>
                  </span>
                  <Icone nome="open_in_new" tamanho={16} className="shrink-0 text-texto-3" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {estadoYt === "pronto" && (
        <div className="mt-4 flex flex-col gap-1 text-sm">
          {linksYt.length === 0 && <p className="text-texto-3">Não encontrei os vídeos.</p>}
          {linksYt.map((l, i) => (
            <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-eletrico hover:underline">
              Abrir playlist no YouTube {linksYt.length > 1 ? `(parte ${i + 1})` : ""} <Icone nome="open_in_new" tamanho={16} />
            </a>
          ))}
          <p className="text-xs text-texto-3">Para guardar, use “Salvar” na playlist dentro do YouTube.</p>
        </div>
      )}
      {(estadoYt === "sem-chave" || estadoYt === "erro") && (
        <div className="mt-4 text-sm">
          <p className="text-texto-3">
            {estadoYt === "sem-chave" ? "A busca automática no YouTube não está disponível agora." : "Não deu certo agora."} Abra cada
            música:
          </p>
          <ul className="mt-2 max-h-56 overflow-y-auto rounded-[10px] bg-sup-2 p-1">
            {musicas.map((m) => (
              <li key={m.id}>
                <a
                  className="block truncate rounded-md px-2 py-1 text-texto-2 hover:bg-sup-3 hover:text-texto"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(busca(m))}`}
                >
                  {m.ano} · {m.titulo}, {m.artista}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
