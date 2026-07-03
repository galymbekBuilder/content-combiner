# Architecture — Content Combiner

## Data Flow

```
User Input
    │
    ├─ text          ──────────────────────────────────────────────────┐
    ├─ URL           → POST /api/upload-url → r.jina.ai/{url}          │
    ├─ YouTube URL   → POST /api/upload-url → youtube-transcript        │
    └─ audio file    → GET  /api/upload-url (presigned) → Storage      │
                       POST /api/generate (after upload)               │
                                                                        ▼
                                                              jobs table (status: pending)
                                                                        │
                                                                        ▼
                                                         POST /api/generate
                                                         → QStash enqueues job
                                                                        │
                                                                        ▼
                                                         POST /api/worker  (QStash calls this)
                                                           1. Pull job from DB
                                                           2. Extract content:
                                                              - audio → Groq Whisper transcription
                                                              - URL   → already extracted text
                                                              - text  → use as-is
                                                           3. Generate posts via Gemini 2.5 Flash
                                                              (Telegram, LinkedIn, Twitter)
                                                           4. Generate image per platform
                                                              via pollinations.ai
                                                           5. Save results → jobs.result (JSONB)
                                                           6. Update jobs.status = 'done'
                                                                        │
                                                                        ▼
                                                         GET /api/job/[id]
                                                         → Client polls until status = 'done'
                                                         → Returns result JSON
```

## API Routes

| Method | Route                  | Description                                                              |
|--------|------------------------|--------------------------------------------------------------------------|
| GET    | `/api/upload-url`      | Returns a Supabase Storage presigned URL for direct audio upload         |
| POST   | `/api/generate`        | Creates a `jobs` row, enqueues task to QStash, returns `job_id`         |
| POST   | `/api/worker`          | QStash webhook — runs extraction + LLM generation + image generation     |
| GET    | `/api/job/[id]`        | Returns current job status and result payload                            |

## External Services

| Service              | Package / URL                        | Purpose                          |
|----------------------|--------------------------------------|----------------------------------|
| Supabase             | `@supabase/supabase-js`              | DB (jobs table) + Storage (audio)|
| Google Gemini        | `@ai-sdk/google` + Vercel AI SDK     | Post generation (all 3 platforms)|
| Groq Whisper         | `groq-sdk`                           | Audio → text transcription       |
| QStash               | `@upstash/qstash`                    | Async job queue / webhook        |
| Jina Reader          | `https://r.jina.ai/{url}`            | URL → clean text extraction      |
| youtube-transcript   | `youtube-transcript`                 | YouTube URL → transcript text    |
| Pollinations.ai      | `https://image.pollinations.ai/...`  | Text prompt → image URL          |

## Database Table: `jobs`

```sql
CREATE TABLE jobs (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  status      text        NOT NULL DEFAULT 'pending',
  -- 'pending' | 'processing' | 'done' | 'error'
  input_type  text        NOT NULL,
  -- 'text' | 'url' | 'youtube' | 'audio'
  input_data  text        NOT NULL,
  -- raw text, URL, YouTube URL, or Storage path for audio
  result      jsonb,
  -- {
  --   telegram:  { text: string, image_url: string },
  --   linkedin:  { text: string, image_url: string },
  --   twitter:   { text: string, image_url: string }
  -- }
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
```

## Drizzle Schema Location

`src/db/schema.ts` — single source of truth for the `jobs` table.  
`src/db/index.ts` — Drizzle client initialised with Supabase Postgres connection string.

## Supabase Clients

- `src/lib/supabase/server.ts` — server-side client (cookies, SSR)  
- `src/lib/supabase/client.ts` — browser client (anon key)

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
DATABASE_URL               # Postgres connection string for Drizzle
GOOGLE_GENERATIVE_AI_API_KEY
GROQ_API_KEY
QSTASH_TOKEN
QSTASH_CURRENT_SIGNING_KEY
QSTASH_NEXT_SIGNING_KEY
WORKER_URL                 # Full URL of /api/worker (needed by QStash)
```
