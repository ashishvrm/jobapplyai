-- 006_resumes.sql
-- Uploaded resume metadata and parsed data

CREATE TABLE resumes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  label           TEXT NOT NULL,
  file_path       TEXT NOT NULL,
  file_name       TEXT,
  file_size_bytes INT,
  is_primary      BOOLEAN DEFAULT false,
  parsed_data     JSONB,
  parse_status    TEXT CHECK (parse_status IN ('pending', 'processing', 'done', 'failed')) DEFAULT 'pending',
  parse_error     TEXT,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Only one primary resume per user
CREATE UNIQUE INDEX idx_resumes_one_primary ON resumes(user_id) WHERE is_primary = true;

CREATE INDEX idx_resumes_user_id ON resumes(user_id);

-- Enable RLS
ALTER TABLE resumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY resumes_select ON resumes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY resumes_insert ON resumes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY resumes_update ON resumes
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY resumes_delete ON resumes
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE resumes IS 'Uploaded resume files with AI-parsed structured data.';
