// Arte de divulgação do Resta Um, desenhada para o gerador de imagens do Next (next/og, Satori):
// só flexbox e estilos inline. Usada na prévia de link (opengraph-image) e nos posts
// gerados por scripts/gerar-divulgacao.tsx.
import fs from "node:fs";
import path from "node:path";

export type Formato = "link" | "post" | "story";
export const TAMANHOS: Record<Formato, { width: number; height: number }> = {
  link: { width: 1200, height: 630 },
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

export const FUNDO = "#111014";
export const SUP = "#1b1820";
export const ROXO = "#8b3dff";
export const ELETRICO = "#c77dff";
export const TEXTO = "#f4f1f8";
export const TEXTO_2 = "#b9b2c4";

export function fontesDaArte() {
  const ler = (peso: number) => fs.readFileSync(path.join(process.cwd(), "src", "fontes", `Roboto-${peso}.ttf`));
  return [
    { name: "Roboto", data: ler(400), weight: 400 as const, style: "normal" as const },
    { name: "Roboto", data: ler(700), weight: 700 as const, style: "normal" as const },
    { name: "Roboto", data: ler(900), weight: 900 as const, style: "normal" as const },
  ];
}

/** O alto-falante dos subwoofers (o mesmo desenho do favicon). */
export function altoFalante(): string {
  const parafusos = [0, 60, 120, 180, 240, 300]
    .map((g) => {
      const x = (100 + 89 * Math.cos((g * Math.PI) / 180)).toFixed(1);
      const y = (100 + 89 * Math.sin((g * Math.PI) / 180)).toFixed(1);
      return `<circle cx="${x}" cy="${y}" r="4" fill="${ELETRICO}"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<defs>
<radialGradient id="c" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#3a3442"/><stop offset=".7" stop-color="#1a1720"/><stop offset="1" stop-color="#0c0b0f"/></radialGradient>
<radialGradient id="r" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="${ROXO}" stop-opacity="0"/><stop offset="1" stop-color="${ROXO}" stop-opacity=".6"/></radialGradient>
<radialGradient id="t" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#5a5266"/><stop offset="1" stop-color="#141218"/></radialGradient>
</defs>
<circle cx="100" cy="100" r="97" fill="${SUP}" stroke="#3a3442" stroke-width="3"/>${parafusos}
<circle cx="100" cy="100" r="78" fill="#0d0c10" stroke="${ROXO}" stroke-width="6"/>
<circle cx="100" cy="100" r="68" fill="url(#c)"/><circle cx="100" cy="100" r="68" fill="url(#r)"/>
<path d="M 48 70 A 60 60 0 0 1 112 41" fill="none" stroke="${ELETRICO}" stroke-width="5" stroke-linecap="round" opacity=".7"/>
<circle cx="100" cy="100" r="30" fill="url(#t)" stroke="#000" stroke-opacity=".6" stroke-width="2"/>
<ellipse cx="91" cy="89" rx="10" ry="6" fill="#fff" opacity=".16"/>
<circle cx="100" cy="100" r="88" fill="none" stroke="${ELETRICO}" stroke-width="1.5" opacity=".35"/>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Ícones simples em SVG (a fonte não tem ▶ nem ✓). */
export const svgUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
export const PLAY = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="#fff"/></svg>`);
const CHECK = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
);

/** Marca: quadrado roxo com barras de equalizador + nome. */
export function Marca({ escala }: { escala: number }) {
  const barras = [0.45, 0.8, 1, 0.65, 0.35];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18 * escala }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 5 * escala,
          width: 72 * escala,
          height: 72 * escala,
          borderRadius: 20 * escala,
          background: ROXO,
        }}
      >
        {barras.map((h, i) => (
          <div key={i} style={{ width: 6 * escala, height: 40 * escala * h, borderRadius: 4 * escala, background: "#fff" }} />
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 44 * escala, fontWeight: 900, color: TEXTO, letterSpacing: -1 }}>
        Resta<span style={{ color: TEXTO_2, fontWeight: 700 }}>Um</span>
      </div>
    </div>
  );
}

/** Mini-grade do jogo: cartas escondidas e uma salva. */
function Cartas({ escala, quantas }: { escala: number; quantas: number }) {
  const lado = 128 * escala;
  return (
    <div style={{ display: "flex", gap: 14 * escala }}>
      {Array.from({ length: quantas }, (_, i) => {
        const salva = i === Math.floor(quantas / 2);
        return (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10 * escala,
              padding: 10 * escala,
              borderRadius: 18 * escala,
              background: salva ? "#241c33" : SUP,
              border: `${salva ? 3 : 1}px solid ${salva ? ELETRICO : "#2e2a35"}`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: lado,
                height: lado,
                borderRadius: 12 * escala,
                background: salva ? ROXO : "#25212b",
                color: salva ? "#fff" : "#4a4453",
                fontSize: 64 * escala,
                fontWeight: 900,
              }}
            >
              {salva ? "♪" : "?"}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: 20 * escala,
                fontWeight: 700,
                color: salva ? "#fff" : TEXTO_2,
                padding: `${6 * escala}px ${16 * escala}px`,
                borderRadius: 999,
                background: salva ? ROXO : "#25212b",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {salva && <img src={CHECK} width={22 * escala} height={22 * escala} alt="" style={{ marginRight: 6 * escala }} />}
              {salva ? "Salva" : "Salvar"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Arte({ formato, endereco }: { formato: Formato; endereco: string }) {
  const { width, height } = TAMANHOS[formato];
  const horizontal = formato === "link";
  const escala = horizontal ? 0.9 : formato === "post" ? 1.15 : 1.3;
  const falante = altoFalante();
  const tamFalante = horizontal ? 620 : formato === "post" ? 760 : 900;

  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width,
        height,
        background: FUNDO,
        fontFamily: "Roboto",
        overflow: "hidden",
      }}
    >
      {/* subwoofer grande saindo pela borda */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={falante}
        width={tamFalante}
        height={tamFalante}
        alt=""
        style={{
          position: "absolute",
          right: horizontal ? -170 : -tamFalante * 0.32,
          top: horizontal ? 5 : formato === "post" ? 640 : 1080,
          opacity: 0.55,
        }}
      />
      {/* faixa roxa no topo */}
      <div style={{ position: "absolute", left: 0, top: 0, width, height: 8, background: ROXO, display: "flex" }} />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          padding: horizontal ? "60px 64px" : formato === "post" ? "84px 76px" : "130px 84px",
        }}
      >
        <Marca escala={escala} />

        <div style={{ display: "flex", flexDirection: "column", gap: 22 * escala }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: horizontal ? 68 : formato === "post" ? 86 : 90,
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: -2,
              color: TEXTO,
            }}
          >
            <span>10 músicas por ano.</span>
            <span style={{ display: "flex" }}>
              Você salva&nbsp;<span style={{ color: ELETRICO }}>só uma.</span>
            </span>
          </div>
          <div style={{ display: "flex", fontSize: 30 * escala, color: TEXTO_2, maxWidth: horizontal ? 760 : formato === "post" ? 600 : 700 }}>
            Dos anos 70 até hoje, brasileiras e gringas. No fim, as suas escolhas se enfrentam no mata-mata.
          </div>
        </div>

        {!horizontal && <Cartas escala={escala * 0.95} quantas={3} />}

        <div style={{ display: "flex", alignItems: "center", gap: 20 * escala }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12 * escala,
              padding: `${18 * escala}px ${34 * escala}px`,
              borderRadius: 999,
              background: ROXO,
              color: "#fff",
              fontSize: 30 * escala,
              fontWeight: 700,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={PLAY} width={30 * escala} height={30 * escala} alt="" />
            Jogue grátis
          </div>
          <div style={{ display: "flex", fontSize: 30 * escala, fontWeight: 700, color: TEXTO }}>{endereco}</div>
        </div>
      </div>
    </div>
  );
}
