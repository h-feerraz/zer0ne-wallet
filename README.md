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

Cada push na `main` publica na Vercel. O build roda `pnpm vercel-build`, que aplica as migrações pendentes antes do `next build`.

O banco de produção é PostgreSQL no Supabase (São Paulo). Na Vercel, defina as variáveis **só no ambiente Production**, para que builds de Preview não migrem o banco real:

- `DATABASE_URL`: transaction pooler do Supabase (`*.pooler.supabase.com`, porta 6543), usada pelo app.
- `DIRECT_URL`: session pooler do Supabase (`*.pooler.supabase.com`, porta 5432), usada pelas migrações. Não use o host direto `db.<ref>.supabase.co`, que só tem IPv6.
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `ALLOWED_EMAILS`: login e cadastro restrito (veja `.env.example`). `BETTER_AUTH_SECRET` é obrigatório em produção: o app não inicia sem um segredo real.

**Passo obrigatório após o primeiro deploy:** crie a sua própria conta logo em seguida, antes de divulgar a URL. O cadastro não verifica o e-mail, então, até a conta existir, qualquer pessoa que souber um e-mail da lista de permitidos pode se cadastrar com ele.

**Previews sem login:** como `BETTER_AUTH_*` valem só em Production, os previews da Vercel não permitem entrar (a URL deles não é a de `BETTER_AUTH_URL`). Isso é intencional.

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui. PostgreSQL com Prisma 7. Testes com Vitest.
