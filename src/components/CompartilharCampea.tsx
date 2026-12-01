"use client";

import { useState } from "react";
import type { Musica } from "@/lib/tipos";
import { Icone } from "./Icone";

/**
 * Botão que gera o cartão da campeã (imagem 1080x1920) e abre o compartilhamento do celular
 * (Instagram, WhatsApp...). Onde o navegador não compartilha arquivos, baixa a imagem.
 */
export function CompartilharCampea({
  modulo,
  campea,
  vice,
  participantes,
}: {
  modulo: string;
  campea: Musica;
  vice: Musica | null;
  participantes: number;
}) {
  const [estado, setEstado] = useState<"livre" | "gerando" | "baixado" | "erro">("livre");

  async function compartilhar() {
    setEstado("gerando");
    const q = new URLSearchParams({ modulo, c: campea.id, n: String(participantes) });
    if (vice) q.set("v", vice.id);
    const texto = `Minha campeã no Resta Um: ${campea.titulo}, de ${campea.artista} (${campea.ano}). E a sua, qual seria?`;
    const site = `${location.origin}/${modulo}`;
    try {
      const r = await fetch(`/api/cartao?${q}`);
      if (!r.ok) throw new Error(String(r.status));
      const arquivo = new File([await r.blob()], "resta-um-minha-campea.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], text: `${texto} ${site}` });
        } catch (e) {
          if ((e as Error).name !== "AbortError") throw e; // fechar o menu não é erro
        }
        setEstado("livre");
        return;
      }
      const url = URL.createObjectURL(arquivo);
      const a = document.createElement("a");
      a.href = url;
      a.download = arquivo.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setEstado("baixado");
    } catch {
      setEstado("erro");
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button type="button" onClick={compartilhar} disabled={estado === "gerando"} className="botao botao-cheio">
        <Icone nome="share" tamanho={20} />
        {estado === "gerando" ? "Gerando cartão…" : "Compartilhar"}
      </button>
      {estado === "baixado" && (
        <p className="text-sm text-texto-2">Cartão baixado. Poste nos stories ou mande no WhatsApp.</p>
      )}
      {estado === "erro" && <p className="text-sm text-texto-2">Não deu para gerar o cartão agora. Tente de novo.</p>}
    </div>
  );
}
