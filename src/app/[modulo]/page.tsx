import { notFound } from "next/navigation";
import { anosDoModulo, generosNoModulo, getModulo, MODULOS, MODULOS_ATIVOS, musicasPorAno } from "@/lib/catalogo";
import { BarraTopo } from "@/components/Moldura";
import { MenuModulo } from "@/components/MenuModulo";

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

  const anos = anosDoModulo(m);
  const totalMusicas = [...musicasPorAno(m).values()].reduce((s, l) => s + l.length, 0);
  const estilos = generosNoModulo(m);
  const emBreve = MODULOS.filter((x) => x.tipo === "estilo" && x.origem === m.origem);

  return (
    <>
      <BarraTopo atual={m.slug} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32">
        <section className="pb-8 pt-10 sm:pt-14">
          <p className="text-sm font-medium uppercase tracking-[0.14em] text-texto-3">Uma música por ano</p>
          <h1 className="mt-2 text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[1.02] tracking-tight">{m.nome}</h1>
          <p className="mt-3 max-w-xl text-base text-texto-2 sm:text-lg">
            Cada ano traz as 10 mais tocadas entre as músicas lançadas nele. Você fica com uma e as outras saem. No final, as
            suas escolhas se enfrentam até sobrar uma.
          </p>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-texto-3">Anos</dt>
              <dd className="text-xl font-bold">
                {anos[0]} a {anos.at(-1)}
              </dd>
            </div>
            <div>
              <dt className="text-texto-3">Músicas</dt>
              <dd className="text-xl font-bold">{totalMusicas}</dd>
            </div>
            <div>
              <dt className="text-texto-3">Estilos</dt>
              <dd className="text-xl font-bold">{estilos.length}</dd>
            </div>
          </dl>
        </section>

        <MenuModulo modulo={m.slug} />

        <section className="mt-12">
          <h2 className="text-lg font-semibold">Módulos por estilo</h2>
          <p className="text-sm text-texto-3">Logo cada estilo vai ter o seu próprio jogo e ranking.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {emBreve.map((e) => (
              <li key={e.slug} className="flex h-9 items-center gap-2 rounded-[10px] bg-sup-1 px-3.5 text-sm text-texto-3">
                {e.nome}
                <span className="rounded-full bg-sup-3 px-2 py-0.5 text-[11px] text-texto-2">em breve</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
