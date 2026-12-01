import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoTela } from "@/components/CabecalhoTela";

export const metadata: Metadata = {
  title: "Privacidade | Resta Um",
  description: "O que o Resta Um guarda, o que envia e como apagar.",
};

const ATUALIZADA = "1 de dezembro de 2026";

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-texto-2">{children}</div>
    </section>
  );
}

export default function Privacidade() {
  return (
    <main className="flex flex-1 flex-col pb-32">
      <CabecalhoTela voltar="/" titulo="Privacidade" subtitulo={`Atualizada em ${ATUALIZADA}`} />

      <article className="mx-auto w-full max-w-2xl px-4">
        <p className="mt-8 rounded-2xl bg-sup-2 p-4 text-[15px] leading-relaxed text-texto-2">
          Resumo: o Resta Um não tem login, não pede nome, e-mail nem telefone, e não usa cookies. Para contar os votos,
          o seu navegador guarda um código aleatório que não identifica você. As indicações da Amazon são links de
          associado.
        </p>

        <Secao titulo="O que fica guardado no seu aparelho">
          <p>Usamos o armazenamento local do navegador (localStorage), que fica só no seu aparelho:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>as músicas que você salvou em cada ano, o ano em que parou e as décadas escolhidas;</li>
            <li>o andamento do seu mata-mata;</li>
            <li>preferências, como o modo rápido, e se você já viu o tutorial;</li>
            <li>
              um <strong className="font-semibold text-texto">código aleatório do aparelho</strong>, criado na primeira
              vez que você vota. Ele serve para que cada aparelho tenha um voto por ano no placar geral.
            </li>
          </ul>
        </Secao>

        <Secao titulo="O que é enviado para o placar geral">
          <p>Quando você salva uma música ou termina um mata-mata, enviamos para o nosso banco de dados (Supabase):</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>o módulo, o ano e a música escolhida;</li>
            <li>no mata-mata, a campeã, quantas músicas participaram e o chaveamento;</li>
            <li>o código aleatório do aparelho e a data.</li>
          </ul>
          <p>
            Nada disso identifica você. Os rankings mostram só os totais por música, nunca votos individuais. Se você votar
            de novo no mesmo ano, o voto antigo é trocado pelo novo.
          </p>
        </Secao>

        <Secao titulo="Serviços de terceiros">
          <p>
            Para o site funcionar, o seu navegador se conecta a outros serviços. Como em qualquer acesso à internet, eles
            recebem o endereço IP e informações técnicas do navegador:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-texto">Apple e Deezer</strong>: as prévias de 30 segundos e as capas
              dos álbuns vêm dos servidores deles.
            </li>
            <li>
              <strong className="font-semibold text-texto">Vercel</strong>: hospeda o site.
            </li>
            <li>
              <strong className="font-semibold text-texto">Google Fonts</strong>: entrega os ícones.
            </li>
            <li>
              <strong className="font-semibold text-texto">YouTube e Spotify</strong>: só se você clicar para montar a
              playlist; aí vale a política de cada um.
            </li>
          </ul>
          <p>
            Para evitar abuso, o servidor usa o seu IP por alguns minutos para limitar o número de pedidos. O IP fica só na
            memória e não é gravado no banco de dados.
          </p>
        </Secao>

        <Secao titulo="Indicações e links da Amazon">
          <p>
            O site mostra indicações de discos e equipamentos de som com links do Programa de Associados da Amazon.
            Como associado da Amazon, o Resta Um ganha com compras qualificadas, sem custo a mais para você. Os links são
            sempre marcados como indicação.
          </p>
          <p>
            Ao clicar, você vai para o site da Amazon, que usa cookies próprios para saber que a visita veio do Resta Um e
            segue a política de privacidade dela. O Resta Um não recebe seus dados de compra, só relatórios com o total de
            cliques e vendas.
          </p>
        </Secao>

        <Secao titulo="Como apagar os seus dados">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-texto">Novo jogo</strong>, na página do módulo, apaga as suas escolhas
              e o seu mata-mata daquele módulo.
            </li>
            <li>Limpar os dados do site nas configurações do navegador apaga tudo, inclusive o código do aparelho.</li>
            <li>
              Os votos que já foram para o placar geral não têm ligação com você e ficam nos totais. Se você jogar de novo
              com o mesmo código, os votos antigos são substituídos.
            </li>
          </ul>
        </Secao>

        <Secao titulo="Mudanças">
          <p>
            Se o site passar a usar algo novo, como outros anúncios ou cookies, esta página será atualizada antes e você
            verá um aviso.
          </p>
        </Secao>

        <p className="mt-10 text-sm text-texto-3">
          Site por <span className="font-semibold text-texto-2">Mr Zazz</span>.{" "}
          <Link href="/" className="underline underline-offset-2 hover:text-texto">
            Voltar ao jogo
          </Link>
        </p>
      </article>
    </main>
  );
}
