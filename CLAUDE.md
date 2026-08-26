# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev            # runs dev:server + dev:vite together (concurrently)
npm run dev:vite       # Vite SPA on :5173, proxies /api to :4000
npm run dev:server     # Express API on :4000 (tsx watch)

npm run build          # vite build
npm run start:server   # production start of the Express API

npm test               # vitest run
npm run test:watch     # vitest watch mode
npx vitest run src/domain/diagnosis.test.ts   # run a single test file

npm run db:generate    # prisma generate
npm run db:push        # prisma db push
npm run db:seed        # tsx prisma/seed.ts
npm run opportunities:ingest  # tsx scripts/ingest-opportunities.ts
```

There is currently no `lint` script — the old one (`next lint`) was removed along with the Next.js frontend and hasn't been replaced yet.

## Architecture

Single frontend + single backend:

- **`src/main.tsx`** — entry point for a Vite SPA (react-router-dom). Routes and screens live in `src/vite-*.tsx` (`vite-auth.tsx`, `vite-dashboard.tsx`, `vite-live-dashboard.tsx`, `vite-opportunities.tsx`, `vite-resume.tsx`), styled by matching `src/vite-*.css` files. `index.html` is the Vite entry HTML.
- **`server/index.ts`** — the Express API. Owns auth (JWT via `jose`, session cookie `cm_session`, bcrypt password hashing), opportunities, applications, check-ins, diagnosis, profile, and resume endpoints. Auth middleware (`requireUser`) reads the session cookie and sets `response.locals.userId`. `vite.config.ts` proxies `/api` → `http://localhost:4000` in dev.
- **`src/domain/`** — pure, testable business rules independent of framework/transport. `diagnosis.ts` implements the bottleneck-diagnosis heuristic (funnel data → observed bottleneck / probable cause / confidence / recommended focus), consumed by `server/index.ts`. Keep this layer framework-free.
- **`src/lib/job-sources/`** — one module per external job board/API (Adzuna, Greenhouse, Lever, LinkedIn, Gupy, RemoteOK, etc.), aggregated through `index.ts`'s `fetchNewJobsFromAllSources`. Adding a new source means adding a module here and wiring it into the aggregator.
- **`prisma/schema.prisma`** — PostgreSQL via Prisma. Core entities: `User` → `CareerGoal`, `CareerProfile`, `Resume`, `SearchJourney` (funnel counters), `JobApplication`, `Diagnosis` (+ `DiagnosisEvidence`), `WeeklyPlan` (+ `PlanAction`), `Experiment`, `CheckIn`, `Subscription`/`Payment`. `Job` is the scraped/ingested opportunity pool (deduplicated by `url`); `Opportunity` is a user-imported job (unique per `userId`+`sourceUrl`).

A previous Next.js App Router frontend (`src/app/`, `middleware.ts`, duplicate `/api/*` route handlers, `src/components/`) was removed — the Express API in `server/index.ts` is the single source of truth for all endpoints now. `docs/ARCHITECTURE.md` and `docs/ROUTES.md` may still describe the old Next.js setup and should be treated as stale until updated.

## Product status

The product is mid-pivot: `docs/descoberta/README.md` states the team is validating new problem hypotheses (H1–H4, centered on diagnosing a job seeker's "bottleneck") before committing to any UI, navigation, or data model. `docs/diagnostico/METODO-MATCH-v0.1.md` is the current spec for the diagnosis engine that `src/domain/diagnosis.ts` implements. Treat the existing frontend/data model as inherited infrastructure, not an approved architecture — check `docs/` before assuming a screen or flow should be extended.

Other docs worth checking for a given task: `docs/DOMAIN.md`, `docs/DIAGNOSIS_ENGINE.md`, `docs/USER_FLOWS.md`, `docs/SECURITY.md`, `docs/BILLING.md`, `docs/OPPORTUNITY_SOURCES.md`, `docs/MVP_STATUS.md`.
