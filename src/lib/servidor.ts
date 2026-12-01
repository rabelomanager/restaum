import "server-only";
import { timingSafeEqual } from "node:crypto";

// Utilidades de segurança para as rotas de API (rodam só no servidor).

/** IP do cliente atrás do proxy da Vercel. */
export function ipDoCliente(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "desconhecido"
  );
}

/**
 * Limite simples por janela deslizante, em memória.
 * Na Vercel cada instância tem a sua memória, então é uma barreira contra abuso
 * de um único cliente, não um limite global exato.
 */
const janelas = new Map<string, number[]>();
export function dentroDoLimite(chave: string, max: number, janelaMs: number): boolean {
  const agora = Date.now();
  const lista = (janelas.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (lista.length >= max) {
    janelas.set(chave, lista);
    return false;
  }
  lista.push(agora);
  janelas.set(chave, lista);
  if (janelas.size > 5000) {
    // evita crescer sem fim
    for (const [k, v] of janelas) if (!v.some((t) => agora - t < janelaMs)) janelas.delete(k);
  }
  return true;
}

/** Aceita só chamadas vindas do próprio site (bloqueia uso da API por outros domínios). */
export function mesmaOrigem(req: Request): boolean {
  const origem = req.headers.get("origin");
  if (!origem) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origem).host === new URL(req.url).host || new URL(origem).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function muitasRequisicoes() {
  return Response.json(
    { erro: "Muitas requisições. Tente de novo em instantes." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}

/** Garante que uma URL vinda de terceiros é https e de um host esperado. */
export function urlSegura(url: unknown, hosts: RegExp): string | null {
  if (typeof url !== "string" || !url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && hosts.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Tarefas agendadas (Vercel Schedules): só com o cabeçalho Authorization: Bearer <CRON_SECRET>. */
export function tarefaAutorizada(req: Request): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || segredo.length < 16) return false;
  const recebido = Buffer.from(req.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${segredo}`);
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}
