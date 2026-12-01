import { notFound } from "next/navigation";
import { getModulo, musicasDoModulo } from "@/lib/catalogo";
import { Jogo } from "@/components/Jogo";

export default async function PaginaJogar(props: PageProps<"/[modulo]/jogar">) {
  const { modulo } = await props.params;
  const { ano } = await props.searchParams;
  const m = getModulo(modulo);
  if (!m) notFound();
  const anoNum = Number(Array.isArray(ano) ? ano[0] : ano);
  return <Jogo modulo={m.slug} musicas={musicasDoModulo(m)} anoInicial={Number.isFinite(anoNum) ? anoNum : null} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
