# zer0ne-wallet

Sistema de finanças pessoais baseado no Método de Fluxo de Caixa. Ele projeta o saldo de cada dia dos próximos 12 meses para apoiar decisões no presente.

O vocabulário do domínio está em [`CONTEXT.md`](CONTEXT.md), e as decisões de arquitetura estão em [`docs/adr/`](docs/adr/).

## Como rodar

Requisitos: Node.js 24, pnpm e Docker.

```bash
cp .env.example .env
docker compose up -d   # banco PostgreSQL de teste, descartável, na porta 5433
pnpm install           # também gera o client do Prisma
pnpm db:migrate
pnpm dev
```

Abra <http://localhost:3000>.

Os testes (`pnpm test`) incluem testes de integração que apagam dados. Eles usam só um banco separado, `zer0ne_wallet_test` (`TEST_DATABASE_URL`, no mesmo container), que o próprio `pnpm test` cria e migra. Eles recusam bancos fora desta máquina e nunca tocam no banco de desenvolvimento (`DATABASE_URL`), onde ficam a sua conta e os seus lançamentos.

## Deploy

Cada push na `main` publica na Vercel. O build roda `pnpm vercel-build` (`scripts/vercel-build.mjs`), que aplica as migrações pendentes **só em Production** e depois roda o `next build`. Builds de Preview nunca migram o banco.

O banco de produção é PostgreSQL no Supabase (São Paulo), ligado à Vercel pela integração Supabase for Vercel, que sincroniza as URLs do banco no projeto:

- `POSTGRES_URL`: transaction pooler (porta 6543), usada pelo app. `DATABASE_URL`, se definida, tem prioridade.
- `POSTGRES_URL_NON_POOLING`: conexão de sessão (porta 5432), usada pelas migrações. `DIRECT_URL`, se definida, tem prioridade. Na Vercel nunca se usa a URL do pooler de transação para migrar.
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `ALLOWED_EMAILS`: login e cadastro restrito (veja `.env.example`). Sem `BETTER_AUTH_URL`, a produção usa o domínio de produção da Vercel. `BETTER_AUTH_SECRET` é obrigatório em produção: o app não inicia sem um segredo real.

**Passo obrigatório após o primeiro deploy:** crie a sua própria conta logo em seguida, antes de divulgar a URL. O cadastro não verifica o e-mail, então, até a conta existir, qualquer pessoa que souber um e-mail da lista de permitidos pode se cadastrar com ele.

**Previews sem login:** como `BETTER_AUTH_*` valem só em Production, os previews da Vercel não permitem entrar (a URL deles não é a de `BETTER_AUTH_URL`). Isso é intencional.

**Verificação após um deploy** (em https://zer0ne-wallet.vercel.app):

1. Abrir `/` sem sessão redireciona para `/login`.
2. Criar conta com um e-mail fora de `ALLOWED_EMAILS` é recusado com a mensagem de cadastro fechado.
3. Entrar com a sua conta mostra o saldo de hoje no topo.
4. Criar um lançamento muda o saldo de hoje (ou o saldo projetado do dia dele); depois, apague-o se for só um teste.

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui. PostgreSQL com Prisma 7. Testes com Vitest.
