import { notFound } from "next/navigation";
import { getModulo } from "@/lib/catalogo";
import { Rankings } from "@/components/Rankings";

export default async function PaginaRankings(props: PageProps<"/[modulo]/rankings">) {
  const { modulo } = await props.params;
  if (!getModulo(modulo)) notFound();
  return <Rankings modulo={modulo} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
