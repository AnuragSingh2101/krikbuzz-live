# Krikbuzz Live

A real-time, mobile-first cricket match centre built as an npm workspaces monorepo (`apps/web`, `apps/server`, `packages/shared`). It combines live ball-by-ball scorecards, WebSocket updates with replay, over predictions with race-condition-safe database locking, a ranked leaderboard, moderated fan chat, an admin dashboard, and Google Gemini AI assistance.

- **Repository:** https://github.com/AnuragSingh2101/krikbuzz-live
- **Live Frontend:** https://krikbuzz-live-web-five.vercel.app/
- **Backend API:** https://krikbuzz-live-api-ra9s.onrender.com

## Key Features

- **Authentication & Roles (`FAN` / `ADMIN`):** `bcrypt` password hashing, JWT Bearer auth, per-IP rate limiting on signup/login (`10 req / min`), and server-side role enforcement (`requireRole`).
- **Matches & Live Scorecards:** Match list with `All` / `Live` / `Upcoming` / `Completed` tabs, tabular scoreboards (`CRR`, `RRR`), ball-by-ball timeline, and `Batters` / `Bowlers` tables per innings.
- **Live Simulator & WebSockets (`/ws`):** Persistent match simulator (`apps/server/src/simulator.ts`) that persists deliveries before broadcasting, triggers async AI commentary, and scores completed-over predictions. Supports optional JWT verification (`?token=`), ordered replay (`?since=<seq>`), 30s ping/pong heartbeats, and 1 MB outbound buffer backpressure.
- **Over Predictions & Leaderboard:** Predict runs per over (`0-5`, `6-10`, `11+`). Locked at the first ball of the target over via `SELECT ... FOR UPDATE` inside `prisma.$transaction`. Idempotent scoring (`10` exact, `3` adjacent, `0` non-adjacent) and deterministic ranked leaderboard.
- **Fan Chat & AI Moderation:** Match-scoped real-time chat with `5 msgs / 10s / user` sliding-window rate limiting (HTTP `429` + `Retry-After`) and Gemini AI moderation (fails closed with HTTP `503` if unavailable).
- **Gemini AI Assistant (`@google/genai`):** Ball-by-ball commentary, database-grounded **Ask the Match** Q&A (with optional browser Voice input), and in-progress / completed innings summaries.
- **Admin Dashboard (`/admin`):** System overview metrics, create new match fixtures (`POST /api/admin/matches`), start/stop the ball simulator, view registered users, and inspect chat moderation logs.
- **PWA Support:** Web app manifest (`apps/web/public/manifest.json`) and service worker (`apps/web/public/sw.js`) for basic offline route caching.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 3, `lucide-react` |
| Backend | Node.js, Express 4, TypeScript (`tsx`), `ws`, Zod, `bcrypt`, `jsonwebtoken` |
| Database | Neon PostgreSQL + Prisma 7.10.1 (`@prisma/adapter-pg`) |
| AI | Google Gemini API via official `@google/genai` SDK |
| Shared | `@krikbuzz/shared` TypeScript package |

## Folder Structure

```text
Krikbuzz Live/
├── apps/
│   ├── server/
│   │   ├── prisma/              # schema.prisma, migrations/, seed.ts
│   │   ├── prisma7.config.ts    # Prisma 7 CLI config
│   │   ├── scripts/             # load-test.mjs
│   │   └── src/
│   │       ├── ai/              # gemini.client.ts, ai-provider.ts, commentary.service.ts
│   │       ├── middleware/      # auth.middleware.ts, rate-limit.middleware.ts
│   │       ├── routes/          # auth, match, ball, prediction, chat, ai, admin
│   │       ├── utils/           # scorecalc, matchengine, predictions, moderation
│   │       ├── __tests__/       # node:test suites
│   │       ├── app.ts           # Express app + global error handler
│   │       ├── index.ts         # HTTP + WS server + simulator bootstrap
│   │       ├── pubsub.ts        # EventBus abstraction (in-memory / Redis-ready)
│   │       ├── simulator.ts     # Persistent ball simulator
│   │       └── ws.ts            # WebSocket server & broadcasters
│   └── web/
│       ├── public/              # manifest.json, sw.js
│       └── src/
│           ├── app/             # /, /login, /matches, /matches/[id], /admin
│           ├── components/      # AuthNav, AiAssistantPanel, ChatPanel, PredictionPanel, LeaderboardPanel
│           └── lib/             # env.ts, utils.ts
├── packages/
│   └── shared/src/index.ts      # Shared TypeScript types
├── .env.example
├── ARCHITECTURE.md
├── AI_USAGE.md
├── TESTING.md
└── package.json
```

## Prerequisites

- **Node.js** >= 20 (`v22.16.0` tested)
- **npm** >= 10 (`10.9.2` tested)
- **Neon PostgreSQL** database URL
- (Optional) **Google Gemini API key** (free tier)

## Local Setup

1. **Install dependencies:**

   ```powershell
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `apps/server/.env` (or root `.env`) and fill in your values. Never commit real `.env` files or expose backend secrets with `NEXT_PUBLIC_`.

   | Variable | App | Default | Purpose |
   | --- | --- | --- | --- |
   | `NODE_ENV` | `server` | `development` | Runtime mode |
   | `PORT` | `server` | `4000` | Express & WebSocket port |
   | `CORS_ORIGIN` | `server` | `http://localhost:3000` | Allowed frontend origin |
   | `DATABASE_URL` | `server` | required | Neon PostgreSQL connection string |
   | `JWT_SECRET` | `server` | required | JWT signing secret |
   | `JWT_EXPIRES_IN` | `server` | `1d` | JWT expiry |
   | `GEMINI_API_KEY` | `server` | optional | Google Gemini API key (backend only) |
   | `GEMINI_MODEL` | `server` | `gemini-3.5-flash-lite` | Gemini model name |
   | `AI_MODERATION_ENABLED` | `server` | `true` | Enable Gemini chat moderation |
   | `AI_COMMENTARY_ENABLED` | `server` | `true` | Enable Gemini commentary |
   | `AI_QA_ENABLED` | `server` | `true` | Enable Ask the Match Q&A |
   | `AI_SUMMARY_ENABLED` | `server` | `true` | Enable innings summaries |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `seed` | optional | Seeds the first `ADMIN` user (`bcrypt`) |
   | `SIMULATOR_ENABLED` | `server` | `false` | Auto-start simulator on server boot |
   | `SIMULATOR_INTERVAL_MS` | `server` | `3000` | Delivery interval in ms |
   | `SIMULATOR_MATCH_ID` | `server` | optional | Target match ID for auto-start |
   | `NEXT_PUBLIC_API_URL` | `web` | `http://localhost:4000` | Backend base URL |

3. **Build shared package, generate Prisma client, check migrations, and seed:**

   ```powershell
   npm run build -w @krikbuzz/shared
   npx prisma generate --config=apps/server/prisma7.config.ts
   npx prisma migrate status --config=apps/server/prisma7.config.ts
   npm run seed
   ```

4. **Run frontend and backend concurrently:**

   ```powershell
   npm run dev
   ```

   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:4000`
   - Health Check: `http://localhost:4000/api/health` → `{"status":"ok"}`
   - WebSocket: `ws://localhost:4000/ws?matchId=<id>&since=<seq>`

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run `web` and `server` concurrently |
| `npm run dev:web` | Run Next.js frontend only |
| `npm run dev:server` | Run Express + WebSocket backend only |
| `npm run build` | Build `shared`, `server`, and `web` |
| `npm run typecheck` | TypeScript check across all workspaces |
| `npm run lint` | Run ESLint across the repository |
| `npm run format` / `format:check` | Format / check code style with Prettier |
| `npm test` | Run backend tests (`node:test`) |
| `npm run seed` | Run idempotent database seed script |

## Key API Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{"status":"ok"}` |
| `POST` | `/api/auth/signup` / `/login` | Public | Register (`FAN`) or login |
| `GET` | `/api/auth/me` | JWT | Current user profile |
| `GET` | `/api/matches` | Public | Paginated match list |
| `GET` | `/api/matches/:id` | Public | Match details |
| `GET` | `/api/matches/:id/scorecard` | Public | Innings summary, `CRR`, `RRR`, `batters`, `bowlers` |
| `GET` | `/api/matches/:matchId/balls` | Public | Paginated ball history |
| `POST` | `/api/matches/:id/predictions` | JWT | Submit over prediction (row-locked) |
| `GET` | `/api/matches/:id/predictions/me` | JWT | Current user's predictions |
| `GET` | `/api/matches/:id/leaderboard` | Public | Paginated match leaderboard |
| `GET` / `POST` | `/api/matches/:id/chat` | Public / JWT | Read or post AI-moderated chat |
| `GET` | `/api/matches/:id/commentary` | Public | Ball-by-ball commentary |
| `POST` | `/api/matches/:id/ask` | JWT | Grounded Ask the Match Q&A |
| `GET` | `/api/matches/:id/summary` | Public | In-progress / completed innings summary |
| `GET` | `/api/admin/overview` | `ADMIN` | System counts, simulator status, WS clients |
| `GET` | `/api/admin/users` | `ADMIN` | List registered users |
| `GET` | `/api/admin/moderation` | `ADMIN` | Recent chat moderation log |
| `POST` | `/api/admin/matches` | `ADMIN` | Create a new match fixture |
| `POST` | `/api/admin/simulator/start` / `/stop` | `ADMIN` | Control the ball simulator |

## Testing & Load Testing

```powershell
npm run typecheck
npm run lint
npm test
npm run build
node apps/server/scripts/load-test.mjs 50 demo 4000
```

See [TESTING.md](./TESTING.md), [ARCHITECTURE.md](./ARCHITECTURE.md), and [AI_USAGE.md](./AI_USAGE.md) for details.

## Feature Status

| Feature | Status | Notes |
| --- | --- | --- |
| Auth & Roles (`FAN` / `ADMIN`) | Complete | `bcrypt`, JWT, rate-limited `/signup` & `/login`, `/admin` dashboard |
| Live Feed & Scorecard | Complete | Sequenced `Ball` rows, `CRR`/`RRR`, `Batters` & `Bowlers` tables |
| WebSocket & Replay | Complete | `/ws?matchId=&since=&token=`, 30s heartbeat, 1 MB backpressure |
| Predictions & Leaderboard | Complete | `SELECT ... FOR UPDATE` lock, idempotent `10`/`3`/`0` scoring |
| Fan Chat & AI Moderation | Complete | 5 msgs / 10s rate limit, Gemini moderation (fails closed `503`) |
| Gemini AI Features | Complete | `@google/genai` commentary, grounded Ask the Match, 3-highlight summary |
| Redis Pub/Sub (`G1`) | Complete | `RedisEventBus` (`ioredis`) via `REDIS_URL`, in-memory fallback locally |
| Bonus (`B2`, `B3`) | Complete | PWA manifest + service worker, Voice Ask the Match |

## Test Logins

- **Fan account:** Register any new fan at `/login` (Sign Up tab).
- **Admin account:** Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `apps/server/.env` and run `npm run seed` (never commit real credentials).

## Deployment Notes

- **Frontend (`apps/web`):** Deploy to Vercel with `NEXT_PUBLIC_API_URL` pointing to your backend.
- **Backend (`apps/server`):** Deploy to a persistent Node.js host that supports WebSockets and long-running processes (do **not** deploy the always-on simulator to serverless functions).
- **Database:** Existing Neon PostgreSQL instance. Apply migrations with `npx prisma migrate deploy --config=apps/server/prisma7.config.ts`.
