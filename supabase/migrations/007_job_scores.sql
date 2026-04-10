-- 007_job_scores.sql
-- Cached fit scores per user + job

CREATE TABLE job_scores (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  job_id            UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  overall_score     NUMERIC(5,2) CHECK (overall_score BETWEEN 0 AND 100),
  semantic_score    NUMERIC(5,4),
  skills_score      NUMERIC(5,4),
  seniority_score   NUMERIC(5,4),
  location_score    NUMERIC(5,4),
  salary_score      NUMERIC(5,4),
  matched_skills    JSONB DEFAULT '[]',
  missing_skills    JSONB DEFAULT '[]',
  score_explanation TEXT,
  computed_at       TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT uq_user_job_score UNIQUE (user_id, job_id)
);

CREATE INDEX idx_job_scores_user_id ON job_scores(user_id);
CREATE INDEX idx_job_scores_job_id ON job_scores(job_id);
CREATE INDEX idx_job_scores_overall ON job_scores(user_id, overall_score DESC);

-- Enable RLS
ALTER TABLE job_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY job_scores_select ON job_scores
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY job_scores_insert ON job_scores
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY job_scores_update ON job_scores
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY job_scores_delete ON job_scores
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE job_scores IS 'Cached fit scores: semantic*0.35 + skills*0.30 + seniority*0.15 + location*0.10 + salary*0.10';
