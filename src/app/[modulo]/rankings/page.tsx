import { notFound } from "next/navigation";
import { getModulo, musicasDoModulo } from "@/lib/catalogo";
import { Rankings } from "@/components/Rankings";

export default async function PaginaRankings(props: PageProps<"/[modulo]/rankings">) {
  const { modulo } = await props.params;
  const m = getModulo(modulo);
  if (!m) notFound();
  return <Rankings modulo={m.slug} musicas={musicasDoModulo(m)} />;
}

// Página leve e dependente da URL: renderizar sem shell parcial.
export const instant = false;
