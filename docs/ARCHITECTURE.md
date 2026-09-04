# Arquitetura

O código usa Vite + React + React Router no frontend e Express + Prisma + PostgreSQL no backend. As regras de negócio puras ficam em `src/domain`; as integrações de vagas ficam em `src/lib/job-sources`; a API está em `server/index.ts` e a persistência em `prisma/schema.prisma`.

O fluxo principal passa por `/onboarding`, que salva objetivo e histórico inicial antes do currículo e das oportunidades. Antes de produção, ainda é necessário separar a API por módulos, usar sessões persistidas, mover arquivos para storage privado e adicionar observabilidade e CI.
