// Tarefa diária (Vercel Schedules, "conferir-previas" no vercel.json, 04:00 de Brasília):
// 1. confere se o link de cada prévia guardada ainda toca;
// 2. troca as quebradas por um link novo da Apple (ou tira, e o site volta ao Deezer);
// 3. tenta achar prévia para as músicas que ainda não têm.
// A busca da Apple aceita ~20 por minuto, por isso cada execução faz no máximo BUSCAS_MAX.
// Só roda com o cabeçalho Authorization: Bearer <CRON_SECRET>, que o Vercel envia.
import { getMusica } from "@/lib/catalogo";
import {
  buscarNaApple,
  estadoDaPrevia,
  FalhaBusca,
  marcarVerificadas,
  musicasSemPrevia,
  previasGuardadas,
  removerPrevia,
  salvarPrevia,
} from "@/lib/previas";
import { tarefaAutorizada } from "@/lib/servidor";

export const maxDuration = 60;

const BUSCAS_MAX = 12;
const INTERVALO_BUSCA_MS = 2500;
const CONFERIR_POR_VEZ = 16;

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export async function GET(req: Request) {
  if (!tarefaAutorizada(req)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  if (!process.env.SUPABASE_SECRET_KEY) return Response.json({ erro: "SUPABASE_SECRET_KEY ausente" }, { status: 501 });

  // 1. confere todas as guardadas, 16 por vez
  const guardadas = [...(await previasGuardadas()).entries()];
  const ok: string[] = [];
  const quebradas: string[] = [];
  let incertas = 0;
  for (let i = 0; i < guardadas.length; i += CONFERIR_POR_VEZ) {
    const lote = guardadas.slice(i, i + CONFERIR_POR_VEZ);
    const estados = await Promise.all(lote.map(([, c]) => estadoDaPrevia(c.previa!)));
    estados.forEach((e, j) => {
      if (e === "ok") ok.push(lote[j][0]);
      else if (e === "quebrado") quebradas.push(lote[j][0]);
      else incertas++;
    });
  }
  await marcarVerificadas(ok);

  // 2 e 3. busca substitutas para as quebradas e prévias para as que faltam
  const semPrevia = await musicasSemPrevia(BUSCAS_MAX);
  const fila = [...quebradas, ...semPrevia].slice(0, BUSCAS_MAX);
  let trocadas = 0;
  let removidas = 0;
  let novas = 0;
  let limiteApple = false;
  for (const id of fila) {
    const m = getMusica(id);
    if (!m) continue;
    try {
      const achada = await buscarNaApple(m, true);
      if (achada.previa) {
        await salvarPrevia(id, achada);
        if (quebradas.includes(id)) trocadas++;
        else novas++;
      } else if (quebradas.includes(id)) {
        await removerPrevia(id);
        removidas++;
      }
    } catch (e) {
      if (e instanceof FalhaBusca) {
        limiteApple = true;
        break;
      }
    }
    await espera(INTERVALO_BUSCA_MS);
  }

  return Response.json(
    {
      conferidas: guardadas.length,
      ok: ok.length,
      quebradas: quebradas.length,
      incertas,
      trocadas,
      removidas,
      novas,
      quebradasParaAmanha: Math.max(0, quebradas.length - trocadas - removidas),
      limiteApple,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
