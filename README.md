# Resta Um: Músicas

Jogo de votação: a cada ano aparecem 10 músicas e você **salva só uma**. No fim, as suas
escolhas se enfrentam num **mata-mata** até sobrar a última. Rankings mostram o que o
público mais salvou em cada ano e década.

- **Módulos principais:** `/internacionais` (gringas) e `/brasileiras`, de 1970 a 2025, 10 músicas por ano.
- **Módulos por estilo:** cada estilo (ou grupo de estilos parecidos, como Pagode & Samba) vira um
  jogo com placar próprio, em `/<slug>`. As listas ficam em `src/data/estilos/` e os grupos em
  `GRUPOS` (`src/lib/catalogo.ts`). Um módulo só fica ativo com pelo menos 10 anos de músicas; os
  outros aparecem como "em breve" e passam a valer sozinhos quando as listas crescerem.
- **Playlist:** em "Suas escolhas" o jogador abre as músicas salvas no **YouTube** (playlist
  temporária montada pelo servidor, até 50 vídeos por link) ou no **Spotify** (link de busca de cada
  música, sem login). O login do Spotify foi descartado: desde 2026 apps novos exigem Premium e
  aceitam no máximo 5 usuários.
- **Capas e prévias de 30s:** vêm da API pública do Deezer (`/api/faixa`), sem chave.

## Rodar localmente

```bash
npm install
npm run dev     # http://localhost:3000
```

Sem `.env.local` o site roda em **modo local**: tudo funciona, mas os placares mostram só as
escolhas do próprio aparelho.

## Dados

| Arquivo | Conteúdo |
| --- | --- |
| `src/data/internacional.json` | 10 por ano de **lançamento**: as mais tocadas entre as lançadas naquele ano |
| `src/data/brasil.json` | 10 por ano de **lançamento**: as brasileiras mais tocadas entre as lançadas naquele ano |

Formato: `{ "1970": { "songs": [{ "title", "artist", "genre", "released": "1970-05" }] } }`.
O ano é sempre o do lançamento do single (ou do álbum, se não houve single), não o do auge.

O `id` de cada música é gerado de `ano + título + artista`; trocar a ordem não embaralha votos,
mas **renomear** uma música cria um id novo (os votos antigos ficam órfãos).

Sempre que mudar `src/data` (listas ou grupos), rode `npm run catalogo:sql` e aplique o
`0006_catalogo_dados.sql` gerado no Supabase. O banco só aceita votos em músicas do próprio módulo.
Para conferir as listas de estilo: `npm run estilos:validar`. Cada música fica num estilo só; se
uma música aparecer em dois, defina o estilo dela em `scripts/estilo-unico.mjs` e rode o script.

## Segurança

- Votos e mata-mata passam por funções no banco que validam módulo, ano e música. Não há limite
  de votos: cada aparelho tem 1 voto por ano e jogar de novo só troca o voto.
- As tabelas não podem ser lidas nem gravadas direto com a chave pública.
- `/api/faixa` e `/api/youtube` aceitam só IDs do catálogo e têm limite por IP; a do YouTube só
  responde ao próprio site.
- Cabeçalhos de segurança (CSP, HSTS, anti-iframe) ficam em `next.config.ts`.

## Vídeos do YouTube

Os IDs dos vídeos ficam guardados no Supabase (`0007_youtube_videos.sql`): cada música é buscada na
API no máximo uma vez. A tarefa diária `/api/cron/youtube` (ver `vercel.json`) busca ~90 músicas por
dia até completar o catálogo. Variáveis só no Vercel: `YOUTUBE_API_KEY`, `SUPABASE_SECRET_KEY` (para
gravar os IDs) e `CRON_SECRET` (senha aleatória que protege a tarefa).

## Configuração dos serviços

Copie `.env.example` para `.env.local` e preencha.

1. **Supabase**: crie um projeto, rode no SQL Editor, em ordem, `0001_votacao.sql`, `0002_seguranca.sql`,
   `0003_catalogo_dados.sql`, `0004_sem_limite_ip.sql`,
   `0005_catalogo_por_modulo.sql` e `0006_catalogo_dados.sql` (pasta `supabase/migrations`), e
   copie a `Project URL` e a chave publicável (sb_publishable_...) para `NEXT_PUBLIC_SUPABASE_URL` e
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. As tabelas ficam fechadas por RLS; o site só usa as funções
   `votar`, `totais_do_ano`, `totais_do_modulo`, `registrar_mata_mata`, `ranking_mata_mata`.
2. **YouTube**: no Google Cloud ative a *YouTube Data API v3*, crie uma API key (restrinja à
   API) e coloque em `YOUTUBE_API_KEY` (só servidor). Cada busca usa 100 unidades da cota diária
   de 10.000 (~100 músicas/dia sem cache). Sem a chave, o botão mostra links de busca por música.
3. **Vercel**: importe o repositório do GitHub e cadastre as mesmas variáveis de ambiente.
