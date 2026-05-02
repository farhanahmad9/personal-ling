# PersonaLingua AI

## Overview

AI-powered personal vocabulary language engine. Learns your English vocabulary through casual conversation, builds a personal vocabulary fingerprint (400–1000 words), then generates personalized Chinese lessons based on that vocabulary.

pnpm workspace monorepo using TypeScript.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind + shadcn/ui + wouter routing
- **AI**: OpenAI via Replit AI Integrations (`AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY`)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Architecture

### Artifacts
- `artifacts/personalingua` — React frontend, served at `/`
- `artifacts/api-server` — Express backend, served at `/api`

### Libraries
- `lib/api-spec` — OpenAPI spec + Orval config (codegen source of truth)
- `lib/api-client-react` — Generated React Query hooks
- `lib/api-zod` — Generated Zod validation schemas
- `lib/db` — Drizzle ORM schema + DB client
- `lib/integrations-openai-ai-server` — OpenAI server-side client (streaming, audio, TTS, STT)
- `lib/integrations-openai-ai-react` — React hooks for voice recording/streaming

### Database Tables
- `users` — anonymous user sessions (UUID)
- `vocabulary` — extracted words per user (word, frequency, tier 1/2/3, status, Chinese translation, pinyin)
- `phrases` — extracted phrases per user
- `lessons` — generated personalized lessons (stored as JSON)
- `quiz_results` — quiz answer history
- `conversations` — OpenAI conversation sessions
- `messages` — individual chat messages

### API Routes (all under `/api`)
- `GET/POST /users/me` — get or init user session
- `GET /vocabulary` — list vocab with optional tier/status filters
- `GET /vocabulary/stats` — vocab count by tier and mastery
- `PATCH /vocabulary/:id` — update word status
- `POST /vocabulary/extract` — extract vocabulary from conversation using GPT
- `GET /lessons` — list generated lessons
- `POST /lessons/generate` — generate new personalized lesson using GPT
- `GET /lessons/:id` — get lesson with full content (words, sentences, quiz)
- `POST /quiz-results` — save a quiz answer
- `GET /quiz-results/stats` — accuracy and streak stats
- `GET/POST /openai/conversations` — list or create conversations
- `GET/DELETE /openai/conversations/:id` — get or delete conversation
- `GET /openai/conversations/:id/messages` — list messages
- `POST /openai/conversations/:id/messages` — send message (SSE streaming)
- `POST /openai/conversations/:id/voice-messages` — send voice (STT → GPT → SSE)

### Frontend Pages (wouter)
- `/` — Onboarding chat (SSE streaming, voice input)
- `/vocab` — My Vocabulary (word cards with status, mastery stats)
- `/lessons` — My Lessons (lesson cards, generate button)
- `/lessons/:id` — Lesson Detail (vocab pairs, sentences, quiz)
- `/progress` — Progress dashboard (quiz stats, mastery %)

## User Session

Anonymous sessions — userId stored in localStorage under key `personalingua_user_id`. Sent with every API request as query param or request body field.

## After Codegen

After running codegen, verify `lib/api-zod/src/index.ts` only contains:
```ts
export * from "./generated/api";
```
Orval may overwrite it — restore if needed.
