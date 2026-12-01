import { notFound } from "next/navigation";
import { getModulo, musicasDoModulo } from "@/lib/catalogo";
import { MataMata } from "@/components/MataMata";

export default async function PaginaMataMata(props: PageProps<"/[modulo]/mata-mata">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  if (!m) notFound();
  return <MataMata modulo={m.slug} musicas={musicasDoModulo(m)} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
