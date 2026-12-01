import Link from "next/link";
import { Icone } from "@/components/Icone";

export default function NaoEncontrado() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-24 text-center">
      <Icone nome="music_note" tamanho={48} className="text-texto-3" />
      <h1 className="text-3xl font-extrabold tracking-tight">Página não encontrada</h1>
      <p className="max-w-sm text-texto-2">Esse endereço não existe ou ainda não está liberado.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Link href="/brasileiras" className="botao botao-cheio">
          Músicas Brasileiras
        </Link>
        <Link href="/internacionais" className="botao botao-contorno">
          Músicas Internacionais
        </Link>
      </div>
    </main>
  );
}
