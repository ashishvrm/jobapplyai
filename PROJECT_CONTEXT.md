# JobApplyAI — Project Context & Architecture Reference
> **Claude Code: READ THIS FILE FIRST before every single session. No exceptions.**
> This is the single source of truth. No assumptions. No hallucination. Every decision is documented here.

---

## What This App Does

A personal AI-powered job application system that:
1. Scrapes 2,000+ company career pages (Greenhouse, Lever, Workday, etc.) every 8 hours
2. Parses job descriptions using Gemini AI into structured, searchable data
3. Scores every job 0–100% based on the user's resume and skills
4. Tailors the user's resume specifically for each job using Gemini
5. Auto-applies to jobs — directly via ATS APIs (Greenhouse/Lever) or via Chrome Extension (all other sites)
6. Tracks all applications in a Kanban dashboard with metrics

---

## Monorepo Structure (EXACT — do not deviate)

```
jobapplyai/                          # repo root
├── apps/
│   ├── web/                         # Next.js 14 App Router (deployed to Vercel)
│   │   ├── app/                     # pages, layouts, API routes
│   │   ├── components/
│   │   ├── lib/                     # supabase client, ai helpers, pdf generator
│   │   └── public/
│   └── extension/                   # Chrome Extension Manifest V3
│       ├── manifest.json
│       ├── service-worker.js
│       ├── content.js
│       ├── sidepanel/
│       └── popup/
├── packages/
│   ├── crawler/                     # Node.js crawlers (GitHub Actions only)
│   │   └── src/
│   │       ├── ats/                 # greenhouse.ts, lever.ts, workday.ts, cheerio.ts
│   │       ├── lib/                 # dedup.ts, upsert.ts, ai-parse.ts
│   │       └── index.ts             # batch runner entry
│   └── shared/                      # types, db client, ai utils shared by all packages
│       ├── types.ts
│       ├── supabase.ts
│       └── ai.ts
├── supabase/
│   ├── migrations/                  # SQL migration files (numbered: 001_, 002_, etc.)
│   └── functions/                   # Supabase Edge Functions (Deno runtime)
│       ├── parse-job/index.ts
│       ├── score-job/index.ts
│       ├── tailor-resume/index.ts
│       └── apply-direct/index.ts
└── .github/
    └── workflows/
        ├── crawl-ats.yml            # cron: 0 0,8,16 * * * (3x/day)
        └── crawl-custom.yml         # offset crawl
```

---

## Tech Stack (EXACT — free tier only, no paid services)

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js 14 (App Router) + TypeScript | SSR for SEO on job pages |
| Styling | Tailwind CSS + shadcn/ui | Free, no design subscription |
| Hosting | Vercel Hobby (free) | Auto-deploy from GitHub |
| Database | Supabase PostgreSQL (free, 500MB) | Includes Auth + Storage + Edge Functions |
| Auth | Supabase Auth (email/password) | Built-in, free |
| File Storage | Supabase Storage (1GB free) | Resumes and tailored PDFs |
| Edge Functions | Supabase Edge Functions (Deno, 500K/mo free) | AI pipeline, API routes |
| Crawler Scheduler | GitHub Actions (free for public repos) | Runs every 8 hours |
| Primary AI | Gemini 2.5 Flash-Lite (1000 RPD free) | Job parsing, scoring |
| Quality AI | Gemini 2.5 Flash (250 RPD free) | Resume tailoring |
| AI Fallback | Groq Llama 3.1 8B (14,400 RPD free) | Overflow when Gemini quota hit |
| Vector Search | pgvector (built into Supabase, free) | Semantic job matching |
| Full-Text Search | PostgreSQL tsvector (built-in) | Keyword job search |
| Queue/Cache | Upstash Redis (500K cmds/mo free) | Rate limit tracking, hot cache |
| PDF Generation | pdf-lib (npm, free) | ATS-safe resume PDFs |
| Email | Resend (3000/mo free) | Application confirmations |
| Auto-Apply Browser | Chrome Extension (MV3) | Form fill on any career page |

---

## Database Tables (ALL tables — do not add or remove without updating this doc)

```
companies         — company registry (domain, career_page_url, ats_platform, ats_slug)
jobs              — all scraped jobs (embedding vector(768), fts_vector tsvector GENERATED)
profiles          — user profile (embedding vector(768), preferences)
user_skills       — skills extracted from resume (skill_name, proficiency, years_used)
resumes           — uploaded resume metadata + parsed_data JSONB
job_scores        — cached fit scores per user+job (overall_score, skills_score, etc.)
tailored_resumes  — AI-generated resume versions (content_json, pdf_path, user_approved)
applications      — every apply attempt (status, method, timing, success/failure)
credentials_vault — AES-256-GCM encrypted site logins (never store plaintext passwords)
```

**RLS is enabled on ALL tables except `companies` and `jobs` (public read).**

---

## Environment Variables (ALL variables — see .env.example for values)

### Web App (Vercel + local .env.local)
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_EXTENSION_ID
SUPABASE_SERVICE_KEY
GEMINI_API_KEY
GROQ_API_KEY
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
RESEND_API_KEY
RESEND_FROM_EMAIL
```

### GitHub Actions Secrets (crawler)
```
SUPABASE_URL
SUPABASE_SERVICE_KEY
GEMINI_API_KEY
GROQ_API_KEY
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
```

### Supabase Edge Functions (set via `supabase secrets set`)
```
GEMINI_API_KEY
GROQ_API_KEY
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
RESEND_API_KEY
```

---

## ATS Integration Details (CRITICAL — exact API patterns)

### Greenhouse (public API, no auth)
- List jobs: `GET https://boards-api.greenhouse.io/v1/boards/{ats_slug}/jobs`
- Job detail: `GET https://boards-api.greenhouse.io/v1/boards/{ats_slug}/jobs/{job_id}`
- Apply: `POST https://boards-api.greenhouse.io/v1/boards/{ats_slug}/jobs/{job_id}/applications`
- Apply body: multipart/form-data with first_name, last_name, email, phone, resume (PDF blob)

### Lever (public API, no auth)
- List jobs: `GET https://api.lever.co/v0/postings/{ats_slug}?mode=json&limit=250`
- Apply: `POST https://api.lever.co/v0/postings/{ats_slug}/{job_id}/apply`
- Apply body: JSON with name, email, phone, resume (base64), resumeFilename

### Workday (semi-public CXS API)
- URL pattern: `{tenant}.myworkdayjobs.com/{site}`
- Jobs list: `POST https://{tenant}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs`
- Body: `{"appliedFacets":{},"limit":20,"offset":0,"searchText":""}`
- Use Playwright to intercept XHR — do NOT try to call this directly without the session cookies

### Workable (public API, no auth)
- List jobs: `GET https://apply.workable.com/api/v3/accounts/{slug}/jobs`

### All other career pages
- Use Chrome Extension content script (NOT server-side scraping)
- Extension detects forms, uses Gemini to map fields, fills and submits in user's browser

---

## AI Models — Usage Rules (STRICT)

| Task | Model | Reason |
|------|-------|--------|
| Job description → structured JSON | `gemini-2.5-flash-lite` | High volume, 1000 RPD |
| Resume parsing (one-time per upload) | `gemini-2.5-flash` | Quality critical |
| Job scoring explanation | `gemini-2.5-flash-lite` | Short output, frequent |
| Resume tailoring | `gemini-2.5-flash` | User-facing quality |
| Form field detection (Extension) | `gemini-2.5-flash-lite` | Small, fast |
| Embeddings | `text-embedding-004` (Gemini) | 768-dim for pgvector |
| Fallback for ALL above | `llama-3.1-8b-instant` (Groq) | 14,400 RPD buffer |

**Fallback chain**: Always try Gemini first → catch 429 → switch to Groq → if Groq also 429 → queue for retry, never drop silently.

---

## Job Scoring Formula (EXACT weights — do not change)

```
overall_score = (
  semantic_score  × 0.35  +   // pgvector cosine similarity (1 - distance)
  skills_score    × 0.30  +   // matched_skills / total_job_required_skills
  seniority_score × 0.15  +   // 1.0=exact, 0.7=adjacent, 0.3=2-levels, 0.0=opposite
  location_score  × 0.10  +   // 1.0=preference matches, 0.8=any, 0.2=mismatch
  salary_score    × 0.10      // 1.0=in range, 0.5=no data, 0.2=below minimum
) × 100
```

---

## Auto-Apply Decision Tree

```
User clicks "Apply" on a job
    │
    ├─ ats_platform === 'greenhouse' OR 'lever'?
    │   YES → Call /api/apply/direct (server-side API submission)
    │         → Log to applications table
    │
    └─ All other ATS / custom sites
        YES → Send message to Chrome Extension
              → Extension opens career page in new tab
              → Content script detects form fields
              → Gemini maps fields to user profile
              → Extension fills form + opens side panel
              → User reviews filled form
              → User clicks Confirm → Extension submits
              → Extension calls /api/apply/log with result
```

---

## Credential Vault Security Model

- Passwords are encrypted **client-side** using Web Crypto API (AES-256-GCM)
- Key derived from user's master password via PBKDF2 (never transmitted)
- Only ciphertext + IV stored in Supabase `credentials_vault` table
- Decryption happens ONLY in Chrome Extension, locally
- Server NEVER sees plaintext passwords

---

## Scope Limits for Free Tier (Personal Use)

- Crawler targets: Top 2,000 companies (not 30K — stays within Supabase 500MB)
- Jobs stored: Active jobs from last 30 days only (archive/delete older ones)
- Estimated DB size at these limits: ~80MB — well within 500MB free tier
- One active user (yourself) — Supabase free allows 50K MAU

---

## Files Claude Code Must Never Modify

- `PROJECT_CONTEXT.md` — this file (source of truth)
- `MASTER_CHECKLIST.md` — only update checkboxes, never delete items
- `.env.example` — only add variables, never remove
- `supabase/migrations/*.sql` — append new migrations, never modify existing ones

---

## Naming Conventions

- Database columns: `snake_case`
- TypeScript variables/functions: `camelCase`
- React components: `PascalCase`
- File names: `kebab-case.ts` (except components: `PascalCase.tsx`)
- Supabase Edge Functions: `kebab-case` directory names
- CSS classes: Tailwind only (no custom CSS files unless absolutely necessary)

---

## Before Starting Any Phase

1. Read this file (`PROJECT_CONTEXT.md`) completely
2. Read `MASTER_CHECKLIST.md` and identify what's already done
3. Check `.env.example` — all referenced variables must exist there
4. Run `supabase status` to verify local dev is connected
5. Never create functionality not listed in this document without explicit instruction
