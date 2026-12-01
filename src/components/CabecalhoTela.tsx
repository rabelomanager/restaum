import Link from "next/link";
import { Icone } from "./Icone";

/** Cabeçalho simples das telas internas (voltar + título). */
export function CabecalhoTela({ voltar, titulo, subtitulo }: { voltar: string; titulo: string; subtitulo?: string }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 pt-4">
      <Link href={voltar} className="botao-icone -ml-2" aria-label="Voltar">
        <Icone nome="arrow_back" />
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{titulo}</h1>
        {subtitulo && <p className="text-sm text-texto-2">{subtitulo}</p>}
      </div>
    </div>
  );
}
