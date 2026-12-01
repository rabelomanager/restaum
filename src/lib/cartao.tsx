// Cartão para compartilhar a campeã do mata-mata nos stories (Instagram, WhatsApp).
// 1080x1920, desenhado para o gerador de imagens do Next (next/og): só flexbox e estilos inline.
import { altoFalante, ELETRICO, FUNDO, Marca, PLAY, ROXO, SUP, TEXTO, TEXTO_2 } from "./arte";
import type { Musica } from "./tipos";

export const TAMANHO_CARTAO = { width: 1080, height: 1920 };

export type DadosCartao = {
  campea: Musica;
  capa: string | null;
  vice: Musica | null;
  participantes: number;
  nomeModulo: string; // "Brasileiras", "Gringas"
  endereco: string; // "resta1.vercel.app"
};

const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function Cartao({ campea, capa, vice, participantes, nomeModulo, endereco }: DadosCartao) {
  const { width, height } = TAMANHO_CARTAO;
  const titulo = corta(campea.titulo, 42);
  const tamTitulo = titulo.length > 28 ? 72 : titulo.length > 18 ? 88 : 104;

  return (
    <div style={{ display: "flex", position: "relative", width, height, background: FUNDO, fontFamily: "Roboto", overflow: "hidden" }}>
      {/* subwoofer saindo pela borda de baixo */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={altoFalante()} width={980} height={980} alt="" style={{ position: "absolute", left: 360, top: 1290, opacity: 0.4 }} />
      <div style={{ position: "absolute", left: 0, top: 0, width, height: 10, background: ROXO, display: "flex" }} />

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", padding: "150px 84px 0" }}>
        <Marca escala={0.9} />

        <div style={{ display: "flex", marginTop: 70, fontSize: 34, fontWeight: 700, letterSpacing: 6, color: ELETRICO }}>
          MINHA CAMPEÃ
        </div>
        <div style={{ display: "flex", marginTop: 10, fontSize: 30, color: TEXTO_2 }}>
          no mata-mata das {nomeModulo.toLowerCase()}
        </div>

        {/* capa com aro roxo */}
        <div
          style={{
            display: "flex",
            marginTop: 54,
            padding: 14,
            borderRadius: 48,
            background: ROXO,
            boxShadow: `0 0 120px ${ROXO}`,
          }}
        >
          {capa ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={capa} width={640} height={640} alt="" style={{ borderRadius: 36, objectFit: "cover" }} />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 640,
                height: 640,
                borderRadius: 36,
                background: SUP,
                color: ELETRICO,
                fontSize: 260,
                fontWeight: 900,
              }}
            >
              ♪
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            textAlign: "center",
            justifyContent: "center",
            marginTop: 56,
            fontSize: tamTitulo,
            fontWeight: 900,
            lineHeight: 1.02,
            letterSpacing: -2,
            color: TEXTO,
            maxWidth: 912,
          }}
        >
          {titulo}
        </div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 42, fontWeight: 700, color: TEXTO_2, textAlign: "center" }}>
          {corta(campea.artista, 40)} · {campea.ano}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 40,
            padding: "14px 30px",
            borderRadius: 999,
            background: SUP,
            border: "2px solid #2e2a35",
            fontSize: 30,
            color: TEXTO_2,
          }}
        >
          A melhor entre {participantes} músicas, uma de cada ano
        </div>
        {vice && (
          <div style={{ display: "flex", marginTop: 18, fontSize: 28, color: "#8f879b", textAlign: "center", maxWidth: 900 }}>
            Na final, derrubou {corta(vice.titulo, 34)} ({vice.ano})
          </div>
        )}
      </div>

      {/* chamada */}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 190,
          width,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 22,
        }}
      >
        <div style={{ display: "flex", fontSize: 44, fontWeight: 900, color: TEXTO }}>E a sua, qual seria?</div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "20px 40px",
            borderRadius: 999,
            background: ROXO,
            color: "#fff",
            fontSize: 36,
            fontWeight: 700,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PLAY} width={34} height={34} alt="" />
          {endereco}
        </div>
      </div>
    </div>
  );
}
