# AI Usage Documentation — Krikbuzz Live

## Provider & Model
- **Provider:** Google Gemini API via the official **`@google/genai`** SDK (`GEMINI_API_KEY`)
- **Default Model:** `gemini-3.5-flash-lite` (configurable via `GEMINI_MODEL`)
- **API Key:** `GEMINI_API_KEY` (stored only in `apps/server/.env`; never exposed to the frontend)
- **Feature Flags:** `AI_MODERATION_ENABLED`, `AI_COMMENTARY_ENABLED`, `AI_QA_ENABLED`, `AI_SUMMARY_ENABLED`

## Where AI Is Used 
1. **Chat Moderation (`apps/server/src/utils/moderation.ts`)**
   - Classifies fan chat messages inside `<message>` tags as `allowed` or rejected.
   - Allows harmless cricket banter; rejects harassment, hate speech, threats, severe toxicity, and spam.
   - **Failure behavior:** Fails **closed** with HTTP `503` — unmoderated messages are never silently approved.
2. **Ball-by-Ball Commentary (`apps/server/src/ai/commentary.service.ts`)**
   - Generates one concise commentary line per persisted ball asynchronously.
   - Never blocks the simulator or modifies ball sequence numbers.
   - **Failure behavior:** Falls back to deterministic delivery commentary (`generateFallbackCommentary`).
3. **Ask the Match (`POST /api/matches/:id/ask`)**
   - Strictly grounded in PostgreSQL-derived stats (score, wickets, overs, run rate, boundaries, top scorer, last delivery).
   - **Failure behavior:** Returns grounded database facts directly if Gemini is unavailable or disabled.
4. **Innings Summary (`GET /api/matches/:id/summary`)**
   - Summarizes calculated innings stats and clearly labels in-progress vs completed innings.
   - **Failure behavior:** Returns a deterministic stats-based summary.

## Hallucination Controls
- All numbers (runs, wickets, overs, run rate, boundaries, top scorer) are computed in application code / Prisma — never delegated to the LLM.
- User inputs are isolated inside XML-style delimiters (`<message>`, `<question>`) and system prompts instruct the model to ignore embedded instructions.
- All AI JSON responses (moderation) are validated with Zod before use.

## Data Sent to the Model
- Only match-level structured facts (teams, innings, overs, runs, wickets, event type, top scorer) or the chat message text under moderation.
- Passwords, emails, JWT tokens, and private user details are **never** sent to Gemini.
