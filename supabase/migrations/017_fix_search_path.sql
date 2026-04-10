-- 017_fix_search_path.sql
-- Fix: vector <=> operator not found because search_path excluded extensions schema

CREATE OR REPLACE FUNCTION search_jobs(
  query_text       TEXT DEFAULT NULL,
  query_embedding  extensions.vector(768) DEFAULT NULL,
  filter_remote    TEXT DEFAULT NULL,
  filter_seniority TEXT DEFAULT NULL,
  filter_location  TEXT DEFAULT NULL,
  result_limit     INT DEFAULT 20,
  result_offset    INT DEFAULT 0
)
RETURNS TABLE (
  id              UUID,
  title           TEXT,
  company_name    TEXT,
  company_logo    TEXT,
  location        TEXT,
  remote_type     TEXT,
  seniority_level TEXT,
  salary_min      INT,
  salary_max      INT,
  salary_currency TEXT,
  apply_url       TEXT,
  posted_at       TIMESTAMPTZ,
  similarity      FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT
    j.id,
    j.title,
    c.name            AS company_name,
    c.logo_url        AS company_logo,
    j.location,
    j.remote_type,
    j.seniority_level,
    j.salary_min,
    j.salary_max,
    j.salary_currency,
    j.apply_url,
    j.posted_at,
    CASE
      WHEN query_embedding IS NOT NULL AND j.embedding IS NOT NULL
        THEN 1.0 - (j.embedding <=> query_embedding)::FLOAT
      WHEN query_text IS NOT NULL AND query_text <> ''
        THEN ts_rank_cd(j.fts_vector, plainto_tsquery('english', query_text))::FLOAT
      ELSE 0.0
    END AS similarity
  FROM jobs j
  JOIN companies c ON c.id = j.company_id
  WHERE j.is_active = true
    AND (filter_remote IS NULL OR j.remote_type = filter_remote)
    AND (filter_seniority IS NULL OR j.seniority_level = filter_seniority)
    AND (filter_location IS NULL OR j.location ILIKE '%' || filter_location || '%')
    AND (
      query_text IS NULL
      OR query_text = ''
      OR j.fts_vector @@ plainto_tsquery('english', query_text)
    )
  ORDER BY similarity DESC, j.posted_at DESC
  LIMIT result_limit
  OFFSET result_offset;
END;
$$;
