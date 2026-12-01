"use client";

import { usePlayer } from "@/lib/faixa";

/**
 * Subwoofers decorativos no fundo (SVG próprio, sem imagens externas).
 * Ficam escuros e nas bordas para não competir com as capas; quando uma prévia
 * toca, os cones pulsam de leve no ritmo.
 */
export function Subwoofers() {
  const { tocando } = usePlayer();
  return (
    <div aria-hidden className={`subwoofers pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden transform-gpu ${tocando ? "tocando" : ""}`}>
      <svg width="0" height="0" className="absolute">
        <defs>
          <radialGradient id="sw-cone" cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#2d2833" />
            <stop offset="70%" stopColor="#141217" />
            <stop offset="100%" stopColor="#0c0b0e" />
          </radialGradient>
          <radialGradient id="sw-tampa" cx="38%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#4a4253" />
            <stop offset="55%" stopColor="#1a171e" />
            <stop offset="100%" stopColor="#0d0c10" />
          </radialGradient>
          <radialGradient id="sw-roxo" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="#8b3dff" stopOpacity="0" />
            <stop offset="85%" stopColor="#8b3dff" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#c77dff" stopOpacity="0" />
          </radialGradient>
          <pattern id="sw-furos" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="0.9" fill="#ffffff" fillOpacity="0.13" />
          </pattern>
          <symbol id="sw-alto-falante" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="98" fill="#151319" stroke="#2a2630" strokeWidth="2" />
            {[0, 60, 120, 180, 240, 300].map((g) => (
              <circle
                key={g}
                cx={(100 + 89 * Math.cos((g * Math.PI) / 180)).toFixed(2)}
                cy={(100 + 89 * Math.sin((g * Math.PI) / 180)).toFixed(2)}
                r="3.2"
                fill="#8b3dff"
              />
            ))}
            <circle cx="100" cy="100" r="80" fill="#0d0c10" stroke="#24212a" strokeWidth="9" />
            {/* anel roxo que acende a cada batida */}
            <circle className="sw-brilho" cx="100" cy="100" r="80" fill="none" stroke="#8b3dff" strokeWidth="5" />
            <g className="sw-cone">
              <circle cx="100" cy="100" r="70" fill="url(#sw-cone)" />
              <circle cx="100" cy="100" r="70" fill="url(#sw-roxo)" />
              <circle cx="100" cy="100" r="66" fill="url(#sw-furos)" />
              <path d="M 48 70 A 60 60 0 0 1 112 41" fill="none" stroke="#a066ff" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
              <g className="sw-tampa">
                <circle cx="100" cy="100" r="27" fill="url(#sw-tampa)" stroke="#000" strokeOpacity="0.5" />
                <ellipse cx="92" cy="90" rx="9" ry="5" fill="#ffffff" opacity="0.08" />
              </g>
            </g>
            {/* ondas de pressão saindo do cone */}
            <circle className="sw-onda" cx="100" cy="100" r="68" fill="none" stroke="#c77dff" strokeWidth="2.5" />
            <circle className="sw-onda sw-onda-2" cx="100" cy="100" r="68" fill="none" stroke="#c77dff" strokeWidth="2" />
          </symbol>
          <symbol id="sw-caixa" viewBox="0 0 220 420">
            <rect x="4" y="4" width="212" height="412" rx="10" fill="#131116" stroke="#2a2630" strokeWidth="3" />
            {[
              [20, 20],
              [200, 20],
              [20, 210],
              [200, 210],
              [20, 400],
              [200, 400],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="#8b3dff" />
            ))}
            <use href="#sw-alto-falante" x="20" y="25" width="180" height="180" />
            <use href="#sw-alto-falante" x="20" y="215" width="180" height="180" />
          </symbol>
        </defs>
      </svg>

      {/* caixa à esquerda, embaixo */}
      <svg className="sw-peca absolute -bottom-24 -left-24 w-[260px] opacity-25 sm:-left-12 sm:w-[300px] sm:opacity-35" viewBox="0 0 220 420">
        <use href="#sw-caixa" />
      </svg>
      {/* alto-falante grande à direita, em cima */}
      <svg className="sw-peca absolute -right-44 top-28 w-[380px] opacity-20 sm:-right-40 sm:w-[460px] sm:opacity-30" viewBox="0 0 200 200">
        <use href="#sw-alto-falante" />
      </svg>
      {/* caixa menor à direita, embaixo (só em telas largas) */}
      <svg className="sw-peca absolute -bottom-32 right-24 hidden w-[200px] opacity-25 lg:block" viewBox="0 0 220 420">
        <use href="#sw-caixa" />
      </svg>
    </div>
  );
}
