// Placar geral do módulo (totais por música e campeãs do mata-mata), com cache de 5 min na CDN.
// A página inicial e os rankings leem daqui em vez de ir direto ao Supabase: com muitas visitas,
// o Supabase entrega no máximo uma resposta por região a cada 5 min, e a franquia de tráfego
// do plano gratuito fica protegida.
// GET /api/placar?modulo=<slug>&tipo=totais|campeas[&fresco=1]
import { getModulo } from "@/lib/catalogo";
import { rpc } from "@/lib/rpc";
import { dentroDoLimite, ipDoCliente, muitasRequisicoes } from "@/lib/servidor";

const FUNCOES = { totais: "totais_do_modulo", campeas: "ranking_mata_mata" } as const;
const CACHE = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };

export async function GET(req: Request) {
  if (!dentroDoLimite(`placar:${ipDoCliente(req)}`, 60, 60_000)) return muitasRequisicoes();

  const params = new URL(req.url).searchParams;
  const modulo = getModulo(params.get("modulo") ?? "");
  const tipo = params.get("tipo") as keyof typeof FUNCOES;
  if (!modulo || !Object.hasOwn(FUNCOES, tipo)) return Response.json({ erro: "pedido inválido" }, { status: 400 });

  const { data, error } = await rpc<unknown[]>(FUNCOES[tipo], { p_modulo: modulo.slug });
  if (error || !data) return Response.json({ erro: "placar indisponível" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  // "fresco": logo depois de o jogador registrar algo, sem esperar o cache
  const fresco = params.get("fresco") === "1";
  return Response.json(data, { headers: fresco ? { "Cache-Control": "no-store" } : CACHE });
}
