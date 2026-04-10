-- 003_jobs.sql
-- All scraped jobs — public read, no RLS

CREATE TABLE jobs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  external_id       TEXT NOT NULL,
  title             TEXT NOT NULL,
  description_raw   TEXT,
  description_parsed JSONB,
  location          TEXT,
  remote_type       TEXT CHECK (remote_type IN ('remote', 'hybrid', 'onsite', 'unknown')) DEFAULT 'unknown',
  employment_type   TEXT CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'internship', 'unknown')) DEFAULT 'unknown',
  seniority_level   TEXT CHECK (seniority_level IN ('intern', 'junior', 'mid', 'senior', 'staff', 'principal', 'director', 'vp', 'ceo', 'unknown')) DEFAULT 'unknown',
  salary_min        INT,
  salary_max        INT,
  salary_currency   TEXT DEFAULT 'USD',
  required_skills   JSONB DEFAULT '[]',
  apply_url         TEXT,
  posted_at         TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  is_active         BOOLEAN DEFAULT true,
  dedup_hash        TEXT UNIQUE NOT NULL,
  embedding         extensions.vector(768),
  fts_vector        tsvector GENERATED ALWAYS AS (
                      to_tsvector('english',
                        coalesce(title, '') || ' ' ||
                        coalesce(location, '') || ' ' ||
                        coalesce(description_raw, '')
                      )
                    ) STORED,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now()
);

-- Vector similarity search index
-- IVFFlat index requires some data to be present; create basic index for now
CREATE INDEX idx_jobs_embedding ON jobs USING hnsw (embedding extensions.vector_cosine_ops);

-- Full-text search index
CREATE INDEX idx_jobs_fts_vector ON jobs USING gin(fts_vector);

-- Query performance indexes
CREATE INDEX idx_jobs_company_id ON jobs(company_id);
CREATE INDEX idx_jobs_active_posted ON jobs(is_active, posted_at DESC);
CREATE INDEX idx_jobs_seniority_level ON jobs(seniority_level);
CREATE INDEX idx_jobs_remote_type ON jobs(remote_type);

COMMENT ON TABLE jobs IS 'All scraped job postings. Public read — no RLS. Embeddings set by Edge Functions.';
