-- 002_companies.sql
-- Company registry — public read, no RLS

CREATE TABLE companies (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain          TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  career_page_url TEXT,
  ats_platform    TEXT CHECK (ats_platform IN ('greenhouse', 'lever', 'workday', 'workable', 'custom')),
  ats_slug        TEXT,
  logo_url        TEXT,
  employee_count  INT,
  industry        TEXT,
  last_crawled_at TIMESTAMPTZ,
  crawl_error     TEXT,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_companies_ats_platform ON companies(ats_platform);
CREATE INDEX idx_companies_last_crawled_at ON companies(last_crawled_at);

COMMENT ON TABLE companies IS 'Company registry with ATS integration details. Public read — no RLS.';
