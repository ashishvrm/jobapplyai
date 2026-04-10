-- 009_applications.sql
-- Every apply attempt with status tracking

CREATE TABLE applications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  job_id              UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
  tailored_resume_id  UUID REFERENCES tailored_resumes(id),
  status              TEXT CHECK (status IN ('queued', 'submitting', 'submitted', 'failed', 'withdrawn')) DEFAULT 'queued',
  apply_method        TEXT CHECK (apply_method IN ('greenhouse_api', 'lever_api', 'extension', 'manual')),
  apply_url           TEXT,
  submitted_at        TIMESTAMPTZ,
  time_to_submit_ms   INT,
  success             BOOLEAN,
  failure_reason      TEXT,
  ats_confirmation_id TEXT,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_applications_user_id ON applications(user_id);
CREATE INDEX idx_applications_job_id ON applications(job_id);
CREATE INDEX idx_applications_status ON applications(user_id, status);
CREATE INDEX idx_applications_created ON applications(user_id, created_at DESC);

-- Enable RLS
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY applications_select ON applications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY applications_insert ON applications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY applications_update ON applications
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY applications_delete ON applications
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE applications IS 'Application tracking. Status: queued → submitting → submitted/failed. Supports withdrawal.';
