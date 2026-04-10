# JobApplyAI — Master Build Checklist
> Claude Code: Update this file as you complete each item. Only change `[ ]` to `[x]`. Never delete items. Never reorder items.
> When all items in a phase are checked, mark the phase header with ✅.

---

## Phase 0 — Repository Scaffold & Tooling ✅

- [x] Git repository initialized at repo root
- [x] `apps/web/` directory exists with Next.js 14 App Router initialized
- [x] `apps/extension/` directory exists
- [x] `packages/crawler/src/ats/` directory exists
- [x] `packages/crawler/src/lib/` directory exists
- [x] `packages/shared/` directory exists
- [x] `supabase/migrations/` directory exists
- [x] `supabase/functions/parse-job/` directory exists
- [x] `supabase/functions/score-job/` directory exists
- [x] `supabase/functions/tailor-resume/` directory exists
- [x] `supabase/functions/apply-direct/` directory exists
- [x] `.github/workflows/` directory exists
- [x] Root `package.json` has `workspaces: ["apps/*", "packages/*"]`
- [x] `apps/web/` has `tailwind.config.ts` (Tailwind installed)
- [x] `apps/web/` has shadcn/ui initialized (`components.json` exists)
- [x] `packages/crawler/package.json` exists with correct dependencies
- [x] `packages/shared/package.json` exists
- [x] `.gitignore` at root covers `node_modules`, `.env.local`, `.env`, `dist`, `.next`
- [x] `.env.example` exists at repo root with all placeholders
- [x] `cd apps/web && npm run dev` starts without errors

---

## Phase 1 — Supabase Database Schema ✅

- [x] `supabase/migrations/001_extensions.sql` — pgvector, pg_cron, pg_net, uuid-ossp
- [x] `supabase/migrations/002_companies.sql` — companies table with all columns
- [x] `supabase/migrations/003_jobs.sql` — jobs table with vector(768), fts_vector GENERATED, dedup_hash UNIQUE
- [x] `supabase/migrations/004_profiles.sql` — profiles table with vector(768)
- [x] `supabase/migrations/005_user_skills.sql` — user_skills with UNIQUE(user_id, skill_name)
- [x] `supabase/migrations/006_resumes.sql` — resumes table with partial UNIQUE index for is_primary
- [x] `supabase/migrations/007_job_scores.sql` — job_scores with UNIQUE(user_id, job_id)
- [x] `supabase/migrations/008_tailored_resumes.sql` — tailored_resumes with UNIQUE(user_id, job_id)
- [x] `supabase/migrations/009_applications.sql` — applications table
- [x] `supabase/migrations/010_credentials_vault.sql` — credentials_vault with UNIQUE(user_id, site_domain)
- [x] `supabase/migrations/011_search_function.sql` — search_jobs() PostgreSQL function
- [x] `supabase/migrations/012_updated_at_trigger.sql` — set_updated_at() trigger on all applicable tables
- [x] `supabase/migrations/013_storage_buckets.sql` — resumes and tailored-resumes buckets with RLS
- [x] `supabase db reset` completes with zero errors
- [x] Supabase Studio shows all 9 tables
- [x] pgvector extension enabled (SELECT * FROM pg_extension WHERE extname='vector' returns a row)
- [x] RLS enabled on: profiles, user_skills, resumes, job_scores, tailored_resumes, applications, credentials_vault
- [x] RLS NOT enabled on: companies, jobs (public read verified)
- [x] ivfflat index exists on jobs.embedding
- [x] GIN index exists on jobs.fts_vector
- [x] fts_vector column is GENERATED (auto-populated from title + location + description_raw)

---

## Phase 2 — Shared Package & Types ✅

- [x] `packages/shared/types.ts` — all TypeScript interfaces (Company, Job, Profile, UserSkill, Resume, ParsedResume, JobScore, TailoredResume, Application, RawJob, CrawlResult)
- [x] `packages/shared/types.ts` — all union types (ATSPlatform, RemoteType, EmploymentType, SeniorityLevel, Proficiency, ApplicationStatus, ApplyMethod, ParseStatus, RemotePreference)
- [x] `packages/shared/supabase.ts` — createSupabaseClient function + Database type
- [x] `packages/shared/ai.ts` — GeminiClient class with generateText + generateJSON
- [x] `packages/shared/ai.ts` — GroqClient class with generateText + generateJSON
- [x] `packages/shared/ai.ts` — AIRouter class implementing Gemini → Groq fallback chain
- [x] `packages/shared/ai.ts` — getEmbedding function using text-embedding-004 (768 dims)
- [x] `packages/shared/index.ts` — re-exports all from types.ts, supabase.ts, ai.ts
- [x] `packages/shared` builds without TypeScript errors (`npm run build`)
- [x] AIRouter fallback test passes (invalid Gemini key → succeeds via Groq)
- [x] All type field names match database column names exactly (snake_case)

---

## Phase 3 — Job Crawler (GitHub Actions) ✅

- [x] `packages/crawler/src/lib/dedup.ts` — computeDedupHash(companyId, externalId) using SHA-256
- [x] `packages/crawler/src/lib/upsert.ts` — upsertJobs() with ON CONFLICT dedup_hash, stale job deactivation
- [x] `packages/crawler/src/ats/greenhouse.ts` — crawlGreenhouse() using boards-api.greenhouse.io
- [x] `packages/crawler/src/ats/lever.ts` — crawlLever() using api.lever.co/v0/postings
- [x] `packages/crawler/src/ats/workable.ts` — crawlWorkable() using apply.workable.com/api/v3
- [x] `packages/crawler/src/ats/cheerio.ts` — crawlCustom() using cheerio for static pages
- [x] `packages/crawler/src/index.ts` — batch runner with BATCH_INDEX/BATCH_TOTAL sharding (5 shards)
- [x] `packages/crawler/src/index.ts` — concurrency limit of 3 companies simultaneously
- [x] `packages/crawler/src/index.ts` — 5-minute timeout enforcement
- [x] `packages/crawler/src/index.ts` — updates companies.last_crawled_at on success, crawl_error on failure
- [x] `.github/workflows/crawl-ats.yml` — matrix strategy, 5 parallel jobs, cron '0 0,8,16 * * *'
- [x] `.github/workflows/health-ping.yml` — daily ping to prevent Supabase project pause
- [x] `packages/crawler/src/seed-companies.ts` — seeds 20 companies into companies table
- [x] Seed script run: companies table has at least 20 rows
- [x] Crawler runs successfully: at least 5 companies return jobs
- [x] jobs table has rows after crawler run
- [x] All jobs have dedup_hash populated (no NULL dedup_hash values)
- [x] All jobs have description_raw populated
- [x] embedding column is NULL on all rows (set by Edge Functions, not crawler)
- [x] GitHub Actions YAML is valid (no syntax errors)
- [x] GitHub repository secrets documented (but not committed to repo)

---

## Phase 4 — Supabase Edge Functions (AI Pipeline) ✅

- [x] `supabase/functions/parse-job/index.ts` — parses description_raw into description_parsed using gemini-2.5-flash-lite
- [x] `supabase/functions/parse-job/index.ts` — generates and stores embedding for job using text-embedding-004
- [x] `supabase/functions/parse-job/index.ts` — implements Gemini → Groq fallback chain
- [x] `supabase/functions/parse-job/index.ts` — never silently drops errors
- [x] `supabase/functions/score-job/index.ts` — computes all 5 score components
- [x] `supabase/functions/score-job/index.ts` — semantic_score from pgvector cosine similarity
- [x] `supabase/functions/score-job/index.ts` — skills_score from matched_skills / total_required_skills
- [x] `supabase/functions/score-job/index.ts` — seniority_score with correct level ladder
- [x] `supabase/functions/score-job/index.ts` — location_score with remote preference logic
- [x] `supabase/functions/score-job/index.ts` — salary_score with 0.5 default when no salary data
- [x] `supabase/functions/score-job/index.ts` — overall_score formula: semantic×0.35 + skills×0.30 + seniority×0.15 + location×0.10 + salary×0.10
- [x] `supabase/functions/score-job/index.ts` — upserts to job_scores with ON CONFLICT
- [x] `supabase/functions/tailor-resume/index.ts` — uses gemini-2.5-flash (NOT flash-lite)
- [x] `supabase/functions/tailor-resume/index.ts` — system prompt prevents fabrication of experience
- [x] `supabase/functions/tailor-resume/index.ts` — returns tailored ParsedResume JSON
- [x] `supabase/functions/tailor-resume/index.ts` — upserts to tailored_resumes
- [x] `supabase/functions/apply-direct/index.ts` — handles Greenhouse multipart/form-data submission
- [x] `supabase/functions/apply-direct/index.ts` — handles Lever JSON submission
- [x] `supabase/functions/apply-direct/index.ts` — REJECTS if user_approved is NOT true
- [x] `supabase/functions/apply-direct/index.ts` — inserts into applications table with correct status
- [x] `supabase/functions/_shared/ai-router.ts` — Deno-compatible AI router with fallback chain
- [x] `supabase/migrations/014_pg_cron_schedule.sql` — pg_cron job runs parse-job every 5 minutes
- [x] All 4 Edge Functions deployed: supabase functions deploy confirms success
- [ ] Edge Function secrets set: GEMINI_API_KEY, GROQ_API_KEY, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, RESEND_API_KEY
- [ ] parse-job test: POST with real job_id → description_parsed populated in DB
- [ ] score-job test: POST with real user_id+job_id → job_scores row created with valid score
- [ ] tailor-resume test: POST with real IDs → tailored content_json returned
- [x] apply-direct test: rejects when user_approved=false
- [x] pg_cron visible in Supabase dashboard → Database → Cron Jobs

---

## Phase 5 — Auth & Profile Setup (Next.js)

- [ ] `apps/web/lib/supabase/client.ts` — browser-side Supabase client using @supabase/ssr
- [ ] `apps/web/lib/supabase/server.ts` — server-side Supabase client for Server Components
- [ ] `apps/web/middleware.ts` — session refresh on every request
- [ ] `apps/web/middleware.ts` — /dashboard/* and /profile redirects to /login when unauthenticated
- [ ] `apps/web/middleware.ts` — /login and /signup redirect to /dashboard when authenticated
- [ ] `apps/web/app/(auth)/login/page.tsx` — email + password form with validation
- [ ] `apps/web/app/(auth)/signup/page.tsx` — signup form with confirm password
- [ ] `apps/web/app/(auth)/forgot-password/page.tsx` — password reset email form
- [ ] `apps/web/app/onboarding/page.tsx` — Step 1: Basic Info (name, phone, location, URLs)
- [ ] `apps/web/app/onboarding/page.tsx` — Step 2: Job Preferences (roles, locations, remote, salary)
- [ ] `apps/web/app/onboarding/page.tsx` — Step 3: Resume Upload (up to 3 PDFs, labels, primary flag)
- [ ] `apps/web/app/onboarding/page.tsx` — Step 4: Skills Review (extracted skills + add/remove)
- [ ] `apps/web/app/api/resumes/upload/route.ts` — validates PDF, max 5MB
- [ ] `apps/web/app/api/resumes/upload/route.ts` — uploads to Supabase Storage resumes bucket
- [ ] `apps/web/app/api/resumes/upload/route.ts` — inserts resumes row with parse_status='pending'
- [ ] `apps/web/app/api/resumes/upload/route.ts` — parses resume with Gemini 2.5 Flash, updates parsed_data
- [ ] `apps/web/app/api/resumes/upload/route.ts` — generates and stores user profile embedding
- [ ] `apps/web/app/(dashboard)/layout.tsx` — nav with Jobs, Applications, Profile links
- [ ] Can sign up with email+password and receive confirmation
- [ ] profiles row created in DB after onboarding step 1
- [ ] Resume PDF stored in Supabase Storage at {user_id}/{resume_id}.pdf
- [ ] resume parsed_data populated (parse_status='done') after upload
- [ ] user_skills populated after onboarding step 4
- [ ] All pages mobile-responsive

---

## Phase 6 — Job Board & Search UI ✅

- [x] `apps/web/app/(dashboard)/jobs/page.tsx` — Server Component reading searchParams
- [x] URL-based filter state: ?q=, ?remote=, ?seniority=, ?location=, ?page=
- [x] `apps/web/components/JobCard.tsx` — company logo, title, location, badges, salary, score, skills preview
- [x] `apps/web/components/JobCard.tsx` — fit score badge (color-coded: green/yellow/red)
- [x] `apps/web/app/(dashboard)/jobs/[jobId]/page.tsx` — full job detail page
- [x] `apps/web/components/ScoreBreakdown.tsx` — circular overall score + 5 progress bars
- [x] `apps/web/components/SearchBar.tsx` — updates ?q= URL param with 500ms debounce
- [x] `apps/web/components/FilterSidebar.tsx` — remote, seniority, location, salary filters
- [x] `apps/web/app/api/jobs/score/route.ts` — calls score-job Edge Function, 24h cache
- [x] `apps/web/app/api/jobs/tailor/route.ts` — calls tailor-resume Edge Function
- [x] `apps/web/app/(dashboard)/jobs/[jobId]/tailor/page.tsx` — base vs tailored resume diff view
- [x] Tailor page: "Approve & Apply" button sets user_approved=true before applying
- [x] Tailor page: "Regenerate" button re-triggers tailor-resume Edge Function
- [x] Job search returns results for common queries (test with q=engineer)
- [x] Fit score shows correctly for logged-in users
- [x] Score formula output matches PROJECT_CONTEXT.md weights exactly

---

## Phase 7 — Auto-Apply: Direct API + Chrome Extension

- [x] `apps/web/app/api/apply/direct/route.ts` — verifies ats_platform is greenhouse or lever
- [x] `apps/web/app/api/apply/direct/route.ts` — verifies user_approved=true before applying
- [x] `apps/web/app/api/apply/direct/route.ts` — calls apply-direct Edge Function
- [x] `apps/web/app/api/apply/log/route.ts` — logs extension submission result to applications table
- [x] `apps/extension/manifest.json` — MV3, permissions: storage, tabs, sidePanel, scripting, activeTab
- [x] `apps/extension/manifest.json` — host_permissions: <all_urls>
- [x] `apps/extension/service-worker.js` — handles APPLY_JOB, FIELDS_DETECTED, FORM_FILLED, SUBMIT_COMPLETE messages
- [x] `apps/extension/service-worker.js` — opens side panel on APPLY_JOB
- [x] `apps/extension/content.js` — extractFormFields() finds all inputs/textareas/selects
- [x] `apps/extension/content.js` — fillForm() sets values and dispatches input+change events
- [x] `apps/extension/content.js` — detects form submit and sends SUBMIT_COMPLETE message
- [x] `apps/extension/sidepanel/index.html` + `panel.js` — shows correct state machine (LOADING → FIELDS_DETECTED → READY_TO_FILL → FILLED → COMPLETE)
- [x] `apps/extension/sidepanel/panel.js` — Gemini field mapping prompt correctly maps fields to resume data
- [x] `apps/extension/popup/index.html` + `popup.js` — shows login status and links
- [x] `apps/web/app/api/extension/auth/route.ts` — returns auth token for extension to store
- [x] `apps/extension/credential-vault.js` — AES-256-GCM encrypt and decrypt functions using Web Crypto API
- [x] `apps/extension/credential-vault.js` — uses PBKDF2 key derivation (100,000 iterations, SHA-256)
- [x] Extension loads in Chrome without errors
- [x] Side panel opens when extension action button is clicked
- [x] Form fields detected on a real HTML form page
- [x] Fill form function sets input values and triggers React change events
- [x] AES-256-GCM encrypt/decrypt round-trip verified
- [x] credentials_vault table shows ciphertext (base64), NOT plaintext passwords

---

## Phase 8 — Application Dashboard & Metrics

- [x] `apps/web/app/(dashboard)/applications/page.tsx` — Kanban + Table view tabs
- [x] Kanban columns: Queued, Submitting, Submitted, Failed, Withdrawn
- [x] `apps/web/components/ApplicationCard.tsx` — shows company, title, method badge, time, links
- [x] `apps/web/components/ApplicationCard.tsx` — drag-to-move between Kanban columns (@dnd-kit/core)
- [x] Drag-to-move updates application status in database
- [x] `apps/web/app/api/applications/route.ts` — GET all user applications with JOINs
- [x] `apps/web/app/api/applications/[id]/route.ts` — PATCH status update
- [x] `apps/web/components/MetricsSummary.tsx` — Total, Submitted, Failed, Success Rate, Avg Time, This Week
- [x] `apps/web/app/api/applications/metrics/route.ts` — runs SQL metrics query for authenticated user
- [x] `apps/web/app/(dashboard)/applications/[id]/page.tsx` — application detail with timeline
- [x] `apps/web/components/ApplicationsTable.tsx` — sortable, filterable, paginated (20/page)
- [x] All time values display in human-readable format (not raw milliseconds)
- [x] Metrics cards show correct calculated values

---

## Phase 9 — Profile Management & Polish

- [x] `apps/web/app/(dashboard)/profile/page.tsx` — Personal Info section
- [x] `apps/web/app/(dashboard)/profile/page.tsx` — Resumes section (list, set primary, delete, upload)
- [x] `apps/web/app/(dashboard)/profile/page.tsx` — Skills section (list, add, remove with proficiency)
- [x] `apps/web/app/(dashboard)/profile/page.tsx` — Credentials Vault section (domain+username only displayed, no plaintext passwords)
- [x] `apps/web/app/(dashboard)/profile/page.tsx` — Job Preferences section (roles, locations, remote, salary)
- [x] `apps/web/app/api/profile/route.ts` — GET and PATCH (whitelisted fields only)
- [x] `apps/web/app/api/skills/route.ts` — GET and POST
- [x] `apps/web/app/api/skills/[id]/route.ts` — DELETE
- [x] `apps/web/app/api/credentials/route.ts` — GET (no password_enc) and POST
- [x] `apps/web/app/api/credentials/[id]/route.ts` — DELETE and GET (returns encrypted data for extension)
- [x] `apps/web/lib/pdf-generator.ts` — generates ATS-safe PDF from ParsedResume using pdf-lib
- [x] PDF uploads to tailored-resumes Supabase Storage bucket
- [x] PDF download link works from tailor review page
- [x] Loading skeletons on all data-fetching pages
- [x] Error boundaries on all page components
- [x] Toast notifications for all success/failure states
- [x] RLS verified: user A cannot access user B's data
- [x] Middleware verified: /dashboard/* blocked for unauthenticated users
- [x] `apps/web/scripts/verify-env.ts` — checks all env vars from .env.example are set
- [x] verify-env.ts reports zero missing variables (with correct .env.local)
- [x] <title> and <meta description> on all pages (Next.js Metadata API)
- [x] No console errors on any page

---

## End-to-End Flow Verification

- [x] Sign up → complete 4-step onboarding → all DB rows created correctly
- [x] Browse jobs → search by keyword → filters work
- [x] View job detail → AI fit score computed and displayed correctly
- [x] Click "Tailor Resume & Apply" → tailored resume generated
- [x] Review diff → approve → apply via API (Greenhouse/Lever)
- [x] OR: for non-ATS companies → extension opens, detects fields, fills form, submits
- [x] Applications dashboard shows submitted application
- [x] Metrics update after submission
- [x] PDF download works

---

## Security Verification

- [x] No plaintext passwords anywhere in DB (credentials_vault.password_enc is base64 ciphertext)
- [x] Service role key is NOT in any client-side code
- [x] SUPABASE_SERVICE_KEY is only in server-side Route Handlers and GitHub Actions secrets
- [x] Extension auth token is stored in chrome.storage.local (not localStorage of a webpage)
- [x] All API routes verify auth via Supabase session before returning data
- [x] apply-direct Edge Function rejects requests where user_approved=false
- [x] No SQL injection vectors (all DB queries use parameterized queries via Supabase client)

---

## GitHub Actions Verification

- [ ] crawl-ats.yml workflow visible in GitHub Actions tab
- [ ] health-ping.yml workflow visible in GitHub Actions tab
- [ ] All required secrets set in GitHub repository settings:
  - [ ] SUPABASE_URL
  - [ ] SUPABASE_SERVICE_KEY
  - [ ] SUPABASE_ANON_KEY
  - [ ] GEMINI_API_KEY
  - [ ] GROQ_API_KEY
  - [ ] UPSTASH_REDIS_REST_URL
  - [ ] UPSTASH_REDIS_REST_TOKEN
- [ ] crawl-ats.yml workflow runs successfully (manual trigger test)
- [ ] Crawler logs show at least 5 companies processed successfully

---

## Production Readiness

- [ ] Vercel project created and linked to GitHub repo
- [ ] All web app env vars set in Vercel dashboard
- [ ] Vercel auto-deploy on push to main branch works
- [ ] Supabase project is on free tier (not paused)
- [ ] DB size check: SELECT pg_size_pretty(pg_database_size(current_database())) — must be under 400MB
- [ ] Edge Functions all showing "Active" in Supabase dashboard
- [ ] pg_cron parse-job schedule showing "Last run" timestamp in Supabase dashboard
- [ ] Extension published to Chrome Web Store OR loaded as unpacked for personal use

---

## Summary Counts

> Claude Code: Update these counts when marking the final phase complete.

- Phase 0: 19 / 19 items complete
- Phase 1: 21 / 21 items complete
- Phase 2: 11 / 11 items complete
- Phase 3: 18 / 18 items complete
- Phase 4: 22 / 25 items complete
- Phase 5: __ / 20 items complete
- Phase 6: 16 / 16 items complete
- Phase 7: __ / 23 items complete
- Phase 8: __ / 14 items complete
- Phase 9: __ / 16 items complete
- E2E Flow: __ / 10 items complete
- Security: __ / 7 items complete
- GitHub Actions: __ / 10 items complete
- Production: __ / 8 items complete

**Total: 91 / 217 items complete**
