# Krikbuzz Live

Real-time cricket match centre built for a five-day full-stack developer challenge.

> **Current status:** Monorepo foundation, shared types, Express API health endpoint, Zod env validation, CORS, and initial responsive Next.js landing page with a static demo match placeholder.
>
> Authentication, database schema (Prisma/Neon), live simulator, WebSockets, predictions, fan chat, and AI match assistance are intentionally **not** implemented yet.

## Folder Structure

```text
Krikbuzz Live/
├── apps/
│   ├── web/            # Next.js App Router frontend (React, TypeScript, Tailwind CSS)
│   └── server/         # Express API backend (TypeScript, Zod, CORS, node:test)
├── packages/
│   └── shared/         # Shared TypeScript interfaces used by web and server
├── docs/               # Architecture decisions and technical notes
├── .env.example        # Safe template of environment variables
├── .gitignore
├── .prettierrc.json
├── eslint.config.mjs   # Shared ESLint 9 flat config
├── package.json        # npm workspaces root configuration
└── tsconfig.base.json  # Shared strict TypeScript compiler options
```

## Prerequisites

- **Node.js** >= 20 (tested with `v22.16.0`)
- **npm** >= 10 (tested with `10.9.2`)

## Getting Started

1. **Install dependencies** from the repository root:

   ```bash
   npm install
   ```

2. **Configure environment variables** (optional for local development because safe defaults exist):

   - Backend: copy `.env.example` to `.env` (or `apps/server/.env`).
   - Frontend: copy `.env.example` to `apps/web/.env.local`.

   Never commit real `.env` or `.env.local` files.

3. **Build the shared package** (required before starting `apps/server` or running `typecheck` on a fresh clone):

   ```bash
   npm run build -w @krikbuzz/shared
   ```

4. **Run frontend and backend concurrently:**

   ```bash
   npm run dev
   ```

   - Frontend (`@krikbuzz/web`): http://localhost:3000
   - Backend (`@krikbuzz/server`): http://localhost:4000
   - Health check: http://localhost:4000/api/health → `{"status":"ok"}`

## Available Root Scripts

| Command                | Description                                           |
| ---------------------- | ----------------------------------------------------- |
| `npm run dev`          | Run `apps/web` and `apps/server` concurrently         |
| `npm run dev:web`      | Run only the Next.js frontend                         |
| `npm run dev:server`   | Run only the Express backend                          |
| `npm run build`        | Build `shared`, then `server`, then `web`             |
| `npm run typecheck`    | Run TypeScript (`tsc --noEmit`) across all workspaces |
| `npm run lint`         | Run ESLint across the repository                      |
| `npm run format`       | Format files with Prettier                            |
| `npm run format:check` | Check formatting without modifying files              |
| `npm test`             | Run backend tests (`GET /api/health`)                 |

## Environment Variables

| Variable              | App           | Default                 | Purpose                                            |
| --------------------- | ------------- | ----------------------- | -------------------------------------------------- |
| `NODE_ENV`            | `apps/server` | `development`           | Runtime mode (`development`, `test`, `production`) |
| `PORT`                | `apps/server` | `4000`                  | HTTP port for the Express API                      |
| `CORS_ORIGIN`         | `apps/server` | `http://localhost:3000` | Allowed frontend origin for CORS                   |
| `NEXT_PUBLIC_API_URL` | `apps/web`    | `http://localhost:4000` | Base URL of the Express API                        |

## Key Version Choices

- **Express `^4.21.2`**: Chosen for mature TypeScript types (`@types/express` v4) and predictable middleware behavior compared with newer major releases.
- **Next.js `^15.5.31` + React `19`**: Patched App Router release with TypeScript and `transpilePackages` support for local workspace packages.
- **Tailwind CSS `^3.4.17`**: Battle-tested configuration compatible with shadcn/ui components.
- **Zod `^3.24.2`**: Validates environment variables at startup so misconfigurations fail fast with clear messages.
- **ESLint `9` flat config + `typescript-eslint` `8`**: Single repository-wide lint configuration with Prettier compatibility (`eslint-config-prettier`).
- **Node built-in test runner (`node:test` + `tsx`)**: Tests `GET /api/health` over real HTTP on an ephemeral port without extra test-framework bloat.

## Further Reading

See [`docs/architecture.md`](./docs/architecture.md) for a concise overview of the current setup.
