# Krikbuzz Live

Real-time cricket match centre built for developer challenge.

## Folder Structure

```text
Krikbuzz Live/
├── apps/
│   ├── web/            
│   └── server/         
├── packages/
│   └── shared/        
├── docs/               
├── .env.example        
├── .gitignore
├── .prettierrc.json
├── eslint.config.mjs   
├── package.json        
└── tsconfig.base.json  
```

## Implemented Endpoints

### Health

| Method | Endpoint | Response |
|--------|----------|----------|
| GET | `/api/health` | `{"status":"ok"}` |

**RBAC Middleware:**
- `requireRole("FAN")` - Allows FAN role users, denies ADMIN
- `requireRole("ADMIN")` - Allows ADMIN users, denies FAN
- Signup always creates role FAN; admin provisioning via `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars only

### Matches

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches` | List matches with cursor/pagination support |
| GET | `/api/matches/:id` | Get match details by ID (404 if not found) |
| GET | `/api/matches/:id/scorecard` | Get scorecard summary (innings totals, run rates) |
| GET | `/api/matches/:id/balls` | Get ball history with `since` filter and pagination |
| GET | `/api/matches/:id/balls/count` | Get total ball count for match |

### Query Parameters

#### Matches Listing (`GET /api/matches`)

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | number (int) | 10 | Items per page (1-50) |
| `cursor` | string | - | Cursor for previous matches (ID-based, order by createdAt desc) |

#### Match Detail (`GET /api/matches/:id`)

| Parameter | Type | Description |
|-----------|------|-------------|
| `id` | string (UUID) | Match ID |

#### Ball History (`GET /api/matches/:id/balls`)

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `since` | number (int) | 0 | Only return balls with seq > since |
| `limit` | number (int) | 100 | Max balls to return (1-500) |


### Response Examples

#### GET /api/matches

```json
{
  "matches": [
    {
      "id": "demo-uuid",
      "title": "IND vs AUS — Demo T20I",
      "teamA": "India",
      "teamB": "Australia",
      "status": "live",
      "venue": "Wankhede Stadium, Mumbai",
      "currentInnings": "1",
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

#### GET /api/matches/:id

```json
{
  "id": "demo-uuid",
  "title": "IND vs AUS — Demo T20I",
  "teamA": "India",
  "teamB": "Australia",
  "status": "live",
  "venue": "Wankhede Stadium, Mumbai",
  "currentInnings": "1",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z",
  "ballCount": 120
}
```

#### GET /api/matches/:id/scorecard

```json
{
  "matchId": "demo-uuid",
  "matchTitle": "IND vs AUS — Demo T20I",
  "innings": [
    {
      "innings": 1,
      "totalRuns": 180,
      "totalWickets": 7,
      "legalOvers": 30,
      "runRate": 5.7,
      "latestSeq": 120
    }
  ]
}
```

#### GET /api/matches/:id/balls?since=0&limit=10

```json
{
  "balls": [
    {
      "id": "ball-uuid-1",
      "seq": 1,
      "innings": 1,
      "overNumber": 0,
      "ballNumber": 1,
      "batter": "R. Sharma",
      "bowler": "M. Starc",
      "runs": 4,
      "extras": 0,
      "wickets": 0,
      "eventType": "four"
    }
  ],
  "nextCursor": 5
}
```

#### GET /api/matches/:id/balls/count

```json
{
  "totalBalls": 120
}
```

### Error Responses

| Status | Code | Description |
|--------|------|-------------|
| 400 | Invalid input | Zod validation failed |
| 401 | Unauthorized | Missing/invalid JWT token |
| 403 | Forbidden | Insufficient permissions (requireRole) |
| 404 | Not found | Match, ball, or user not found |
| 409 | Conflict | Duplicate email on signup |

### Score Calculation Rules

**Total Runs:** Sum of all `runs` values in the innings. Per the Ball model, `runs` already includes extras.

**Total Wickets:** Sum of all `wickets` values in the innings.

**Legal Overs:** Count legal deliveries (balls where `extras === 0` OR `eventType` is not "wide"/"no-ball"), then `Math.floor(legalBalls / 6)` overs with `legalBalls % 6` remaining balls.

**Run Rate:** `(totalRuns / legalBalls) * 6` - runs per 6 legal-ball overs.

**Overs Format:** `X.Y` where X = overs, Y = balls (0-5). e.g., 30.4 = 30 overs and 4 balls.

**Zero Legal Deliveries:** If no legal balls bowled, run rate is 0 and overs is "0.0". This avoids division by zero.

**Extras Representation:** The Ball model has a separate `extras` field (default 0) that accounts for byes, leg byes, wides, and no-balls. Total runs = batter runs + extras.

**Important Note:** The Ball model does not have an explicit `legalDelivery` flag. The scoring logic infers legal deliveries based on:
- `extras === 0` → legal delivery
- `extras > 0` and `eventType` is "wide" or "no-ball" → illegal delivery (not counted in legal balls)
- `extras > 0` and `eventType` is null or other (dot, four, six, etc.) → counted as legal (byes/leg byes are off-the-bat but legally bowled)

If the schema needs an explicit `legalDelivery` boolean field, the smallest safe migration would be:

```sql
ALTER TABLE "Ball" ADD COLUMN "legalDelivery" BOOLEAN NOT NULL DEFAULT true;

-- Update existing records
UPDATE "Ball" SET "legalDelivery" = false WHERE "extras" > 0 AND "eventType" IN ('wide', 'no-ball');

-- Add NOT NULL constraint after data is cleaned
-- (or keep as nullable with application-level logic)
```

This ensures accurate legal-ball counting and run rate calculation without guessing.

## Running the Application

```bash
# Install dependencies
npm install

# Build shared package
npm run build -w @krikbuzz/shared

# Start the server
npm run dev:server

# Start frontend
npm run dev:web

# Or run both concurrently
npm run dev

# Health check: http://localhost:4000/api/health → {"status":"ok"}
```

## Environment Variables

| Variable | App | Default | Purpose |
|----------|-----|---------|---------|
| `NODE_ENV` | `apps/server` | `development` | Runtime mode |
| `PORT` | `apps/server` | `4000` | HTTP port |
| `CORS_ORIGIN` | `apps/server` | `http://localhost:3000` | Allowed frontend origin |
| `NEXT_PUBLIC_API_URL` | `apps/web` | `http://localhost:4000` | API base URL |
| `JWT_SECRET` | `apps/server` | (required) | JWT signing secret |
| `JWT_EXPIRES_IN` | `apps/server` | `1d` | JWT expiration time |
| `ADMIN_EMAIL` | `apps/server` | (required) | Admin user email |
| `ADMIN_PASSWORD` | `apps/server` | (required) | Admin user password |

## Key Version Choices

- **Express `^4.21.2`**: Mature TypeScript types and predictable middleware behavior
- **Zod `^3.24.2`**: Validates at startup, fails fast with clear messages
- **Prisma 7.10.1**: ORM with Neon PostgreSQL driver
- **Node built-in test runner**: Tests `GET /api/health` over real HTTP

## Development Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run web and server concurrently |
| `npm run dev:web` | Run Next.js frontend only |
| `npm run dev:server` | Run Express backend only |
| `npm run build` | Build shared, then server, then web |
| `npm run typecheck` | Run TypeScript across all workspaces |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |
| `npm test` | Run backend tests |


## Manual API Testing Instructions

```bash
# Health check
curl http://localhost:4000/api/health

# Auth signup (creates FAN user)
curl -X POST http://localhost:4000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Fan","email":"fan@example.com","password":"StrongPassword123!"}'

# Auth login
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"fan@example.com","password":"StrongPassword123!"}'

# Get auth token from login response, then:
# Protected endpoint with Bearer token
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
curl http://localhost:4000/api/auth/me -H "Authorization: Bearer $TOKEN"

# List matches
curl http://localhost:4000/api/matches

# Match detail
curl http://localhost:4000/api/matches/(demo-match-uuid)

# Ball history
curl "http://localhost:4000/api/matches/(demo-match-uuid)/balls?since=0&limit=10"

# Scorecard
curl http://localhost:4000/api/matches/(demo-match-uuid)/scorecard
```