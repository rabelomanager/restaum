import { notFound } from "next/navigation";
import { getModulo, musicasDoModulo } from "@/lib/catalogo";
import { Escolhas } from "@/components/Escolhas";

export default async function PaginaEscolhas(props: PageProps<"/[modulo]/escolhas">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  if (!m) notFound();
  return <Escolhas modulo={m.slug} nome={m.nome} musicas={musicasDoModulo(m)} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
