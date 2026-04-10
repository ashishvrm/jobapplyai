-- 008_tailored_resumes.sql
-- AI-generated tailored resume versions per job

CREATE TABLE tailored_resumes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  job_id            UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  base_resume_id    UUID REFERENCES resumes(id),
  content_json      JSONB NOT NULL,
  pdf_path          TEXT,
  generation_status TEXT CHECK (generation_status IN ('pending', 'processing', 'done', 'failed')) DEFAULT 'pending',
  user_approved     BOOLEAN DEFAULT false,
  approved_at       TIMESTAMPTZ,
  generation_error  TEXT,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT uq_user_job_tailored UNIQUE (user_id, job_id)
);

CREATE INDEX idx_tailored_resumes_user_id ON tailored_resumes(user_id);
CREATE INDEX idx_tailored_resumes_job_id ON tailored_resumes(job_id);

-- Enable RLS
ALTER TABLE tailored_resumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY tailored_resumes_select ON tailored_resumes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY tailored_resumes_insert ON tailored_resumes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY tailored_resumes_update ON tailored_resumes
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY tailored_resumes_delete ON tailored_resumes
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE tailored_resumes IS 'AI-tailored resume content per job. Must be user_approved before auto-apply.';
