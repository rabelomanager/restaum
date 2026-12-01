import { notFound } from "next/navigation";
import { getModulo, MODULOS_ATIVOS } from "@/lib/catalogo";
import { AbasModulos, Discos } from "@/components/Moldura";
import { MenuModulo } from "@/components/MenuModulo";

export function generateStaticParams() {
  return MODULOS_ATIVOS.map((m) => ({ modulo: m.slug }));
}

export async function generateMetadata(props: PageProps<"/[modulo]">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  return { title: m ? `${m.nome} — Resta Um` : "Resta Um" };
}

export default async function PaginaModulo(props: PageProps<"/[modulo]">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  if (!m) notFound();

  return (
    <main className="relative flex flex-1 flex-col items-center overflow-hidden pb-16">
      <Discos />
      <AbasModulos atual={m.slug} />
      <h1 className="titulo-ouro relative z-10 mt-8 text-center text-[clamp(3.5rem,13vw,8rem)] font-extrabold leading-none">
        MÚSICAS
      </h1>
      <p className="relative z-10 mt-2 px-4 text-center text-xl text-texto/80">{m.nome}</p>
      <p className="relative z-10 mt-1 max-w-md px-4 text-center font-sans text-sm tracking-normal text-texto/55">
        Uma música por ano. Salve só uma — as outras ficam para trás.
      </p>
      <MenuModulo modulo={m.slug} />
    </main>
  );
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
