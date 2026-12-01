// Imagem do cartão da campeã para compartilhar nos stories.
// GET /api/cartao?modulo=<slug>&c=<id da campeã>&v=<id da vice>&n=<participantes>
// Só aceita músicas do catálogo do módulo; a imagem não muda para os mesmos parâmetros,
// então fica em cache na CDN.
import { ImageResponse } from "next/og";
import { fontesDaArte } from "@/lib/arte";
import { Cartao, TAMANHO_CARTAO } from "@/lib/cartao";
import { getModulo, getMusica, musicasDoModulo } from "@/lib/catalogo";
import { buscarNaApple, previaGuardada } from "@/lib/previas";
import { dentroDoLimite, ipDoCliente, muitasRequisicoes, urlSegura } from "@/lib/servidor";

const HOSTS_CAPA = /(^|\.)(mzstatic\.com|dzcdn\.net)$/;

async function capaDe(id: string): Promise<string | null> {
  const guardada = await previaGuardada(id);
  let capa = guardada?.capa ?? null;
  if (!capa) {
    const m = getMusica(id);
    if (m) capa = (await buscarNaApple(m, false).catch(() => null))?.capa ?? null;
  }
  // tamanho certo para o cartão (Apple: .../600x600bb.jpg; Deezer: .../500x500-...)
  return urlSegura(capa?.replace(/\/\d+x\d+bb\./, "/640x640bb.").replace(/\/\d+x\d+-/, "/1000x1000-"), HOSTS_CAPA);
}

export async function GET(req: Request) {
  if (!dentroDoLimite(`cartao:${ipDoCliente(req)}`, 20, 60_000)) return muitasRequisicoes();

  const p = new URL(req.url).searchParams;
  const modulo = getModulo(p.get("modulo") ?? "");
  if (!modulo) return Response.json({ erro: "módulo inválido" }, { status: 400 });
  const doModulo = new Set(musicasDoModulo(modulo).map((m) => m.id));
  const id = p.get("c") ?? "";
  const campea = doModulo.has(id) ? getMusica(id) : undefined;
  if (!campea) return Response.json({ erro: "música inválida" }, { status: 400 });
  const idVice = p.get("v") ?? "";
  const vice = idVice && doModulo.has(idVice) && idVice !== id ? (getMusica(idVice) ?? null) : null;
  const participantes = Math.min(Math.max(Number.parseInt(p.get("n") ?? "", 10) || 2, 2), 100);

  const endereco = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://resta1.vercel.app").host;
  return new ImageResponse(
    <Cartao
      campea={campea}
      capa={await capaDe(campea.id)}
      vice={vice}
      participantes={participantes}
      nomeModulo={modulo.nomeCurto}
      endereco={endereco}
    />,
    {
      ...TAMANHO_CARTAO,
      fonts: fontesDaArte(),
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
