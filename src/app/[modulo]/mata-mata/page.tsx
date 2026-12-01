import { notFound } from "next/navigation";
import { getModulo } from "@/lib/catalogo";
import { MataMata } from "@/components/MataMata";

export default async function PaginaMataMata(props: PageProps<"/[modulo]/mata-mata">) {
  const { modulo } = await props.params;
  if (!getModulo(modulo)) notFound();
  return <MataMata modulo={modulo} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
