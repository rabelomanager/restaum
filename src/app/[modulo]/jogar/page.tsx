import { notFound } from "next/navigation";
import { getModulo, musicasDoModulo } from "@/lib/catalogo";
import { Jogo } from "@/components/Jogo";

export default async function PaginaJogar(props: PageProps<"/[modulo]/jogar">) {
  const { modulo } = await props.params;
  const { ano } = await props.searchParams;
  const m = getModulo(modulo);
  if (!m) notFound();
  const anoNum = Number(Array.isArray(ano) ? ano[0] : ano);
  const anoInicial = Number.isFinite(anoNum) ? anoNum : null;
  // A chave pelo ano pedido faz o jogo começar do zero quando se pede outro ano (ex.: novo jogo).
  // Sem ela, o Next reaproveita a tela da partida anterior, que estava guardada, e volta ao ano antigo.
  return <Jogo key={`${m.slug}-${anoInicial}`} modulo={m.slug} musicas={musicasDoModulo(m)} anoInicial={anoInicial} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
