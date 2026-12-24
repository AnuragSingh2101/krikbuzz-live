# START.md — Complete Guide to Krikbuzz Live

This guide explains **Krikbuzz Live** from scratch so you can run, understand, modify, and confidently demo the entire application during a hackathon.

---

## A. Project Introduction

### What is Krikbuzz Live?
Krikbuzz Live is a **full-stack, mobile-first real-time cricket match centre** built as an npm workspaces monorepo (`apps/web`, `apps/server`, `packages/shared`).

### What problem does it solve?
Cricket fans normally jump between separate apps for live scores, commentary, fan discussions, and predictions. Krikbuzz Live brings them together in one dark, sports-focused interface backed by a real PostgreSQL database, WebSockets, and Gemini AI.

### Main Features (Actually Implemented)
- **Authentication:** JWT-based Sign Up, Sign In, and Sign Out (`/login` + `/api/auth/*`).
- **Matches & Scorecard:** Browse matches (`/matches`) and view live scorecard summaries plus a **Recent Deliveries** ball-by-ball timeline strip (`/matches/[id]`).
- **Over Predictions & Live Leaderboard:** Predict runs per over (`0-5`, `6-10`, `11+`), locked automatically with a database row lock (`FOR UPDATE`) once the over starts. Scoring is idempotent (`10` exact, `3` adjacent, `0` non-adjacent).
- **Fan Chat with Moderation:** Post and read match-day messages with backend moderation (`apps/server/src/utils/moderation.ts`).
- **AI Match Assistant:** Ball-by-ball commentary, **Ask the Match** Q&A, and **Innings Summaries** powered by Gemini (`apps/server/src/ai/`), with safe fallbacks if `GEMINI_API_KEY` is not set.
- **Real-Time WebSockets:** `ws` server mounted at `/ws?matchId=<id>` that broadcasts `ball` and `prediction_scored` events to connected clients.

---

## B. Technology Stack

| Layer | Technology | Why We Chose It |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript | Fast dev/build, clean file-based routing (`/`, `/login`, `/matches`, `/matches/[id]`). |
| Styling | Tailwind CSS 3 + `lucide-react` | Responsive dark sports UI without heavy component bloat. |
| Backend | Node.js, Express 4, TypeScript (`tsx`) | Predictable REST API middleware, easy to explain and extend. |
| Real-Time | `ws` WebSocket server | Lightweight pub/sub per match (`clientsByMatch`). |
| Database | Neon PostgreSQL + Prisma 7.10.1 (`@prisma/adapter-pg`) | Serverless cloud Postgres with type-safe queries and migrations. |
| Auth | `bcrypt` + `jsonwebtoken` (JWT) | Secure password hashing and stateless Bearer tokens. |
| Validation | Zod | Validates environment variables and every API request payload. |
| AI | Google Gemini REST API (`fetch`) | No heavy SDK required; direct calls in `apps/server/src/ai/gemini.client.ts`. |
| Shared Types | `packages/shared` (`@krikbuzz/shared`) | Keeps frontend/backend types in sync. |

### System Architecture

```text
Browser (Next.js :3000)
   │  REST (fetch + JWT Bearer)
   │  WebSocket (ws://localhost:4000/ws?matchId=...)
   ▼
Express API + WebSocket Server (:4000)
   ├── Auth & Middleware (JWT, CORS, rate limiting)
   ├── Match / Ball / Prediction / Chat / AI Routes
   ├── Match Engine & Simulator (apps/server/src/simulator.ts)
   ├── AI Provider (Gemini API via fetch)
   ▼
Neon PostgreSQL (Prisma 7 + @prisma/adapter-pg)
```

---

## C. Project Folder Structure

```text
Krikbuzz Live/
├── apps/
│   ├── server/
│   │   ├── prisma/
│   │   │   ├── schema.prisma          # Database models (User, Match, Ball, Prediction, ChatMessage, Commentary)
│   │   │   ├── migrations/            # Applied SQL migrations
│   │   │   └── seed.ts                # Idempotent demo match + 6 balls + commentary seed
│   │   ├── prisma7.config.ts          # Prisma 7 CLI config
│   │   └── src/
│   │       ├── index.ts               # HTTP server + attachWebSocketServer
│   │       ├── app.ts                 # Express app & mounted routes
│   │       ├── db.ts                  # Shared PrismaClient instance
│   │       ├── env.ts                 # Zod env validation
│   │       ├── ws.ts                  # WebSocket server & broadcasters
│   │       ├── simulator.ts           # Background ball simulator
│   │       ├── ai/                    # gemini.client.ts, ai-provider.ts, index.ts
│   │       ├── middleware/            # auth.middleware.ts, rate-limit.middleware.ts
│   │       ├── routes/                # auth, match, ball, prediction, chat, ai routes
│   │       ├── utils/                 # scorecalc, matchengine, predictions, moderation
│   │       └── __tests__/             # health.test.ts, scorecalc.test.ts, predictions.test.ts
│   └── web/
│       └── src/
│           ├── app/
│           │   ├── layout.tsx         # Shared header (with AuthNav) & footer
│           │   ├── page.tsx           # Landing page with demo card & Live feature cards
│           │   ├── login/page.tsx     # Sign In / Sign Up page
│           │   └── matches/
│           │       ├── page.tsx       # Clickable match list
│           │       └── [id]/page.tsx  # Full Match Centre (Scorecard, Balls, AI, Chat, Predictions, Leaderboard)
│           ├── components/            # AuthNav, AiAssistantPanel, ChatPanel, PredictionPanel, LeaderboardPanel
│           └── lib/                   # env.ts, utils.ts
├── packages/
│   └── shared/src/index.ts            # Shared TypeScript interfaces
├── docs/architecture.md               # Concise architecture notes
├── .env.example                       # Safe template for env variables
├── package.json                       # Root workspace scripts
└── START.md                           # This guide
```

---

## D. How to Run the Application

### Prerequisites
- **Node.js >= 20** (tested on `v22.16.0`)
- **npm >= 10** (tested on `10.9.2`)
- A **Neon PostgreSQL** connection string (`DATABASE_URL`)
- (Optional) A **Gemini API key** (`GEMINI_API_KEY`)

### 1. Install dependencies
```powershell
npm install
```

### 2. Configure environment variables
Put backend variables in **`apps/server/.env`** (or root `.env`):
```env
NODE_ENV=development
PORT=4000
CORS_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
JWT_SECRET=your_random_secret_here
JWT_EXPIRES_IN=1d

# Optional — Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-1.5-flash
AI_COMMENTARY_ENABLED=true
AI_QA_ENABLED=true
AI_SUMMARY_ENABLED=true
```
Frontend variable (`apps/web/.env.local`, optional since default is `http://localhost:4000`):
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

> Never put `GEMINI_API_KEY`, `DATABASE_URL`, or `JWT_SECRET` in `apps/web/.env.local`.

### 3. Build shared package, run migrations & seed (first time only)
```powershell
npm run build -w @krikbuzz/shared
npx prisma generate --config=apps/server/prisma7.config.ts
npx prisma migrate dev --config=apps/server/prisma7.config.ts
npm run seed
```

### 4. Start both frontend and backend
```powershell
npm run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000`
- Health check: `http://localhost:4000/api/health` → `{"status":"ok"}`
- WebSocket: `ws://localhost:4000/ws?matchId=<id>`

Or run separately:
```powershell
npm run dev:server
npm run dev:web
```

### Common Startup Errors
- **`EADDRINUSE: address already in use :::4000`:** Another server process is still running on port 4000. Find and stop it in PowerShell:
  ```powershell
  Get-NetTCPConnection -LocalPort 4000 | Select-Object -ExpandProperty OwningProcess -Unique
  Stop-Process -Id <PID> -Force
  ```
- **Invalid server environment variables:** Ensure `DATABASE_URL` and `JWT_SECRET` are set in `apps/server/.env`.

---

## E. Complete Application Walkthrough

1. **Landing Page (`/`)**: User sees the hero section, **Open Live Matches →** button, demo match card, and 4 **Live** feature cards (`Ball-by-Ball Commentary`, `Predictions & Leaderboard`, `Fan Chat`, `AI Match Assistant`) linking to `/matches`.
2. **Sign Up / Sign In (`/login`)**:
   - Component: `apps/web/src/app/login/page.tsx`
   - Calls `POST /api/auth/signup` or `POST /api/auth/login` in `apps/server/src/routes/auth.routes.ts`.
   - Password is hashed with `bcrypt`; server returns a signed JWT (`token`) and safe `user` object (no `passwordHash`).
   - Frontend saves `krikbuzz_token` and `krikbuzz_user` in `localStorage` and dispatches `krikbuzz-auth-change` so `AuthNav` updates immediately.
3. **Matches List (`/matches`)**:
   - Fetches `GET /api/matches` from Neon via Prisma.
   - Each card is clickable (`Open Match →`) and navigates to `/matches/[id]`.
4. **Match Centre (`/matches/[id]`)**:
   - **Live WS badge**: Connects to `ws://localhost:4000/ws?matchId=<id>`. When `ball` or `prediction_scored` arrives, the page refreshes automatically.
   - **Scorecard Summary & Recent Deliveries**: Reads `GET /api/matches/:id/scorecard` and `GET /api/matches/:id/balls?since=0&limit=100`.
   - **AI Match Assistant (`AiAssistantPanel.tsx`)**:
     - *Commentary*: `GET /api/matches/:id/commentary`
     - *Ask Match*: `POST /api/matches/:id/ask` (requires JWT)
     - *Summary*: `GET /api/matches/:id/summary?innings=1`
   - **Fan Chat (`ChatPanel.tsx`)**: Reads `GET /api/matches/:id/chat`, posts via `POST /api/matches/:id/chat` (requires JWT, runs through `moderation.ts`).
   - **Over Predictions (`PredictionPanel.tsx`)**: Submits `{ innings, over, bucket }` to `POST /api/matches/:id/predictions` (requires JWT) and loads user history from `GET /api/matches/:id/predictions/me`.
   - **Leaderboard (`LeaderboardPanel.tsx`)**: Fetches `GET /api/matches/:id/leaderboard?page=1&limit=20` and highlights the logged-in user.
5. **Sign Out**: Clicking **Sign Out** in `AuthNav` clears `localStorage` and notifies all mounted components.

---

## F. Understanding AI Integration

- **Model & API:** Google Gemini REST API (`gemini-1.5-flash` by default, configurable via `GEMINI_MODEL`).
- **Location:**
  - `apps/server/src/ai/gemini.client.ts` — builds prompts and performs the `fetch` call to Gemini, plus deterministic fallback commentary.
  - `apps/server/src/ai/ai-provider.ts` — exports `generateBallCommentary`, `askQuestion`, and `generateInningsSummary`, gated by feature flags (`AI_COMMENTARY_ENABLED`, `AI_QA_ENABLED`, `AI_SUMMARY_ENABLED`).
  - `apps/server/src/routes/ai.routes.ts` — exposes `/commentary`, `/ask`, and `/summary` endpoints.
- **No embeddings / RAG / vector DB:** Context is injected directly into the prompt (no vector database or agent framework is used).
- **Safe fallback:** If `GEMINI_API_KEY` is missing or the Gemini request fails, the backend still returns a valid response without crashing.

---

## G. Database Schema & API Endpoints

### Prisma Models (`apps/server/prisma/schema.prisma`)
- **`User`**: `id`, `name`, `email` (unique), `passwordHash`, `role` (`FAN` | `ADMIN`)
- **`Match`**: `id`, `title`, `teamA`, `teamB`, `status`, `venue`, `currentInnings`
- **`Ball`**: `id`, `matchId`, `seq`, `innings`, `overNumber`, `ballNumber`, `batter`, `bowler`, `runs`, `extras`, `wickets`, `eventType`, `legalDelivery` (unique on `[matchId, seq]`)
- **`Prediction`**: `id`, `userId`, `matchId`, `innings`, `overNumber`, `bucket`, `actualRuns?`, `actualBucket?`, `points`, `scoredAt?` (unique on `[userId, matchId, innings, overNumber]`)
- **`ChatMessage`**: `id`, `userId`, `matchId`, `text`, `moderationStatus`
- **`Commentary`**: `id`, `matchId`, `ballId?`, `text`

### Key API Endpoints
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{"status":"ok"}` |
| `POST` | `/api/auth/signup` | Public | Create FAN account |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | JWT | Current user profile |
| `GET` | `/api/matches` | Public | Paginated match list |
| `GET` | `/api/matches/:id` | Public | Match details |
| `GET` | `/api/matches/:id/scorecard` | Public | Innings totals, overs, run rate |
| `GET` | `/api/matches/:matchId/balls` | Public | Ball-by-ball feed |
| `POST` | `/api/matches/:id/predictions` | JWT | Submit prediction (row-locked) |
| `GET` | `/api/matches/:id/predictions/me` | JWT | Logged-in user's predictions |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked leaderboard |
| `GET` / `POST` | `/api/matches/:id/chat` | Public / JWT | Read or post moderated chat |
| `GET` | `/api/matches/:id/commentary` | Public | Ball-by-ball commentary |
| `POST` | `/api/matches/:id/ask` | JWT | Ask the AI Match Assistant |
| `GET` | `/api/matches/:id/summary` | Public | Innings summary |

---

## H. Real-Time Demonstration Script

1. Start both apps with `npm run dev`.
2. Open `http://localhost:3000` — show the dark sports landing page and click **Open Live Matches →**.
3. Click **Sign In** → **Sign Up** → create a fan account (e.g., `demo@krikbuzz.live`).
4. Click **Matches** → **IND vs AUS — Demo T20I** (`Open Match →`).
5. Point out the **Live WS** indicator, **Scorecard Summary**, and **Recent Deliveries** strip.
6. Switch through **Commentary**, **Ask Match** (e.g., *"What is the current score?"*), and **Summary**.
7. Send a message in **Fan Chat**.
8. Submit a prediction for **Innings 1, Over 2 → `6-10`** and show it appearing in **Your Prediction History** and the **Leaderboard**.

---

## I. Hackathon Presentation Prep

### 30-Second Pitch
> Krikbuzz Live is a real-time cricket match centre that combines live ball-by-ball scoring, over predictions with race-condition-safe database locking, a moderated fan chat, and a Gemini-powered AI assistant — all inside one mobile-first TypeScript monorepo.

### Likely Judge Questions
- **How do you prevent predicting after an over starts?** Inside `prisma.$transaction`, we run `SELECT id FROM "Match" WHERE id = $1 FOR UPDATE` before checking `tx.ball.findFirst(...)` for that over.
- **How do you prevent double-scoring points?** `scoreOverPredictions` uses conditional `updateMany({ where: { id, scoredAt: null } })` inside a transaction.
- **How do you keep secrets safe?** `GEMINI_API_KEY`, `DATABASE_URL`, and `JWT_SECRET` live only in `apps/server/.env`, validated by Zod at startup.

---

## J. Quality & Troubleshooting Commands

```powershell
npm run typecheck     # TypeScript check across shared, server, and web
npm run lint          # ESLint across the monorepo
npm test              # Backend unit & HTTP tests (node:test)
npm run build         # Production build for all 3 workspaces
npm run format:check  # Prettier formatting check
```
