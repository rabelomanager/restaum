import { notFound } from "next/navigation";
import { getModulo } from "@/lib/catalogo";
import { Escolhas } from "@/components/Escolhas";

export default async function PaginaEscolhas(props: PageProps<"/[modulo]/escolhas">) {
  const { modulo } = await props.params;
  if (!getModulo(modulo)) notFound();
  return <Escolhas modulo={modulo} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
