# Day 1, Phase 1 — Architecture Notes

## Goals Completed

- npm workspaces monorepo (`apps/web`, `apps/server`, `packages/shared`) + `docs/`.
- Shared strict TypeScript base config (`tsconfig.base.json`) with `strict: true` and `noUncheckedIndexedAccess: true`.
- Shared ESLint 9 flat config (`eslint.config.mjs`) and Prettier (`.prettierrc.json`).
- Zod environment variable validation on both backend (`apps/server/src/env.ts`) and frontend (`apps/web/src/lib/env.ts`).
- CORS configured on Express using `env.CORS_ORIGIN`.
- Temporary root route (`GET /`) and health endpoint (`GET /api/health` returning `{"status":"ok"}`).
- Backend test (`apps/server/src/__tests__/health.test.ts`) using `node:test`, `node:assert/strict`, and native `fetch`.
- Responsive dark sports-oriented Next.js landing page with a clearly marked static demo match card (`MatchSummary` from `@krikbuzz/shared`).

## Intentionally Deferred

- Authentication & user accounts
- Neon PostgreSQL & Prisma schema/migrations
- Match simulator & WebSockets
- Predictions, leaderboard, fan chat, and AI assistant
