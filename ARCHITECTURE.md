# Architecture — Krikbuzz Live

```mermaid
flowchart LR
  Web["Next.js App Router (:3000)"] -- "REST (fetch + JWT)" --> API["Express API (:4000)"]
  Web -- "WebSocket /ws?matchId=&since=" --> WS["ws Hub + Heartbeat"]
  API --> Prisma["Prisma 7 (@prisma/adapter-pg)"]
  Prisma --> Neon[("Neon PostgreSQL")]
  API --> Gemini["Google Gemini (@google/genai)"]
  Sim["Simulator (simulator.ts)"] --> Prisma
  Sim --> WS
  Sim --> Gemini
  WS <-- "Pub/Sub (REDIS_URL)" --> Redis[("Redis")]
```

## Data Model & Indexes
- **`User`**: `id`, `name`, `email` (`@unique`), `passwordHash`, `role` (`FAN` | `ADMIN`).
- **`Match`**: `id`, `title`, `teamA`, `teamB`, `status`, `venue`, `currentInnings`.
- **`Ball`**: `id`, `matchId`, `seq`, `innings`, `overNumber`, `ballNumber`, `batter`, `bowler`, `runs`, `extras`, `wickets`, `eventType`, `legalDelivery` (`@@unique([matchId, seq])`, `@@index([matchId, innings, overNumber])`).
- **`Prediction`**: `id`, `userId`, `matchId`, `innings`, `overNumber`, `bucket`, `actualRuns`, `actualBucket`, `points`, `scoredAt` (`@@unique([userId, matchId, innings, overNumber])`, `@@index([matchId, innings, overNumber])`).
- **`ChatMessage`**: `id`, `userId`, `matchId`, `text`, `moderationStatus`, `createdAt` (`@@index([matchId, moderationStatus, createdAt])`).
- **`Commentary`**: `id`, `matchId`, `ballId`, `text`, `createdAt` (`@@index([matchId, createdAt])`).

## Key Trade-offs
- **In-memory vs Redis:** Rate limiting and `InMemoryEventBus` run in-memory by default for zero-dependency local dev; setting `REDIS_URL` switches `EventBus` to `RedisEventBus` (`ioredis`) for multi-instance WebSocket fanout.
- **Fail-closed moderation:** If Gemini moderation is unavailable, `POST /api/matches/:id/chat` returns HTTP `503` instead of publishing unmoderated messages.
- **Persistent Node.js backend:** The always-on `simulator.ts` and `/ws` hub require a persistent Node.js host rather than serverless functions.
