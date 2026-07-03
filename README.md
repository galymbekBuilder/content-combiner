# Content Combiner

Paste any text, URL, YouTube link, or audio file — get ready-to-publish posts for Telegram, LinkedIn, and Twitter, each with an AI-generated illustration.

## ✨ Features

- **4 input types** — raw text, any web URL (scraped via Jina AI), YouTube video (transcript), or audio file (up to 50 MB)
- **3 platforms in one click** — Telegram (emoji-rich), LinkedIn (professional), Twitter/X (hook + CTA), each tuned to platform constraints
- **AI-generated images** — per-post illustration prompts rendered by Pollinations.ai
- **Async job queue** — Upstash QStash decouples the long-running LLM call from the HTTP response; the UI polls for results
- **Audio transcription** — Groq Whisper large-v3-turbo converts speech to text before generation
- **Streaming LLM** — Gemini 2.5 Flash via Vercel AI SDK streams the JSON response for lower latency

## 🛠 Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| AI — text gen | Vercel AI SDK + Google Gemini 2.5 Flash |
| AI — transcription | Groq SDK (Whisper large-v3-turbo) |
| AI — images | Pollinations.ai |
| Database | Supabase (PostgreSQL) + Drizzle ORM |
| File storage | Supabase Storage |
| Job queue | Upstash QStash |
| URL parsing | Jina AI Reader (`r.jina.ai`) |
| YouTube | `youtube-transcript` |

## 🚀 Quick Start

```bash
git clone https://github.com/your-username/content-combiner.git
cd content-combiner
npm install
cp .env.example .env.local
# fill in .env.local with your keys (see table below)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note:** In development, QStash cannot reach `localhost`, so the worker is called directly via `next/server`'s `after()` hook. Set `WORKER_URL=http://localhost:3000/api/worker`.

## 📁 Project Structure

```
content-combiner/
├── app/
│   ├── page.tsx              # Main UI — tabs, input, result cards
│   └── api/
│       ├── generate/         # POST: creates a job, enqueues to QStash
│       ├── worker/           # POST: processes job (extract → generate → save)
│       ├── job/[id]/         # GET:  status polling endpoint
│       └── upload-url/       # GET:  signed Supabase Storage upload URL
├── lib/
│   ├── extractors.ts         # Content extraction (text / URL / YouTube / audio)
│   ├── llm.ts                # Gemini streaming — generates posts JSON
│   ├── supabase.ts           # Supabase browser + server clients
│   ├── types.ts              # Shared TypeScript types
│   └── db/
│       ├── index.ts          # Drizzle connection
│       └── schema.ts         # `jobs` table schema
├── docs/
│   └── architecture.md       # System design notes
└── drizzle.config.ts         # Drizzle Kit config
```

## 🔑 Environment Variables

| Variable | Description | Where to get |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| `GROQ_API_KEY` | Groq API key for Whisper | [Groq Console](https://console.groq.com/keys) |
| `SUPABASE_URL` | Supabase project URL | Supabase → Settings → API |
| `SUPABASE_ANON_KEY` | Supabase anonymous key | Supabase → Settings → API |
| `SUPABASE_SERVICE_KEY` | Supabase service role key | Supabase → Settings → API |
| `DATABASE_URL` | Postgres connection string | Supabase → Settings → Database |
| `QSTASH_TOKEN` | Upstash QStash token | [Upstash Console](https://console.upstash.com/qstash) |
| `QSTASH_CURRENT_SIGNING_KEY` | QStash webhook signing key | Upstash Console → QStash |
| `QSTASH_NEXT_SIGNING_KEY` | QStash next signing key | Upstash Console → QStash |
| `WORKER_URL` | Public URL of `/api/worker` | Your deployment URL |

See `.env.example` for a ready-to-copy template.

## 📝 License

MIT
