import Link from "next/link";
import { notFound } from "next/navigation";
import { anosDoModulo, getModulo, MODULOS, MODULOS_ATIVOS, musicasDoModulo } from "@/lib/catalogo";
import { Icone } from "@/components/Icone";
import { BarraTopo } from "@/components/Moldura";
import { MenuModulo } from "@/components/MenuModulo";
import { RankingResumo } from "@/components/RankingResumo";

export function generateStaticParams() {
  return MODULOS_ATIVOS.map((m) => ({ modulo: m.slug }));
}

export async function generateMetadata(props: PageProps<"/[modulo]">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  return { title: m ? `${m.nome} | Resta Um` : "Resta Um" };
}

export default async function PaginaModulo(props: PageProps<"/[modulo]">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  if (!m) notFound();

  const musicas = musicasDoModulo(m);
  const anos = anosDoModulo(m);
  const principal = MODULOS.find((x) => x.tipo === "principal" && x.origem === m.origem)!;
  const estilos = MODULOS.filter((x) => x.tipo === "estilo" && x.origem === m.origem);
  const ativos = estilos.filter((x) => x.ativo);
  // só mostra como "em breve" os estilos que já têm músicas suficientes
  const emBreve = estilos.filter((x) => !x.ativo && x.pronto);
  const ehEstilo = m.tipo === "estilo";

  return (
    <>
      <BarraTopo origem={m.origem} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32">
        <section className="pb-8 pt-10 sm:pt-14">
          {ehEstilo ? (
            <Link href={`/${principal.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-texto-3 hover:text-texto">
              <Icone nome="arrow_back" tamanho={16} /> {principal.nome}
            </Link>
          ) : (
            <p className="text-sm font-medium uppercase tracking-[0.14em] text-texto-3">Uma música por ano</p>
          )}
          <h1 className="mt-2 text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[1.02] tracking-tight">{m.nome}</h1>
          <p className="mt-3 max-w-xl text-base text-texto-2 sm:text-lg">
            {ehEstilo
              ? `As mais ouvidas de ${m.nome.toLowerCase().startsWith("mpb") ? "MPB" : m.nome} lançadas em cada ano. Você fica com uma por ano e no final as suas escolhas se enfrentam até sobrar uma.`
              : "Cada ano traz as 10 mais tocadas entre as músicas lançadas nele. Você fica com uma e as outras saem. No final, as suas escolhas se enfrentam até sobrar uma."}
          </p>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-texto-3">{ehEstilo ? "Anos no jogo" : "Anos"}</dt>
              <dd className="text-xl font-bold">
                {ehEstilo ? `${anos.length}, de ${anos[0]} a ${anos.at(-1)}` : `${anos[0]} a ${anos.at(-1)}`}
              </dd>
            </div>
            <div>
              <dt className="text-texto-3">Músicas</dt>
              <dd className="text-xl font-bold">{musicas.length}</dd>
            </div>
          </dl>
        </section>

        <MenuModulo modulo={m.slug} musicas={musicas} />

        <RankingResumo modulo={m.slug} musicas={musicas} />

        <section className="mt-12" aria-labelledby="titulo-estilos">
          <h2 id="titulo-estilos" className="text-lg font-semibold">
            {ativos.length > 0 ? "Jogue por estilo" : "Em breve: jogue por estilo"}
          </h2>
          <p className="text-sm text-texto-3">
            {ativos.length > 0
              ? "Cada estilo tem o seu próprio jogo e ranking."
              : "Cada estilo vai ter o seu próprio jogo e ranking."}
          </p>
          {ativos.length > 0 && (
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {ativos
                .filter((x) => x.slug !== m.slug)
                .map((x) => (
                  <li key={x.slug}>
                    <Link href={`/${x.slug}`} className="cartao flex h-full flex-col gap-1 p-3.5 transition hover:bg-sup-2">
                      <span className="font-semibold">{x.nome}</span>
                      <span className="text-xs text-texto-3">
                        {x.totalAnos} anos · {x.totalMusicas} músicas
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
          {emBreve.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {emBreve.map((e) => (
                <li key={e.slug} className="flex h-9 items-center gap-2 rounded-[10px] bg-sup-1 px-3.5 text-sm text-texto-3">
                  {e.nome}
                  <span className="rounded-full bg-sup-3 px-2 py-0.5 text-[11px] text-texto-2">em breve</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
