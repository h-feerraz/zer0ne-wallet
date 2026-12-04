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

Abra <http://localhost:3000>. Os testes (`pnpm test`) incluem testes de integração que só rodam contra o banco local.

## Deploy

Cada push na `main` publica na Vercel. O build roda `pnpm vercel-build`, que aplica as migrações pendentes antes do `next build`.

O banco de produção é PostgreSQL no Supabase (São Paulo). Na Vercel, defina as variáveis **só no ambiente Production**, para que builds de Preview não migrem o banco real:

- `DATABASE_URL`: transaction pooler do Supabase (`*.pooler.supabase.com`, porta 6543), usada pelo app.
- `DIRECT_URL`: session pooler do Supabase (`*.pooler.supabase.com`, porta 5432), usada pelas migrações. Não use o host direto `db.<ref>.supabase.co`, que só tem IPv6.
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `ALLOWED_EMAILS`: login e cadastro restrito (veja `.env.example`).

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui. PostgreSQL com Prisma 7. Testes com Vitest.
