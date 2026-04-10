-- 005_user_skills.sql
-- Skills extracted from user resumes

CREATE TABLE user_skills (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  skill_name     TEXT NOT NULL,
  category       TEXT,
  proficiency    TEXT CHECK (proficiency IN ('beginner', 'intermediate', 'advanced', 'expert')),
  years_used     NUMERIC(4,1),
  last_used_year INT,
  created_at     TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT uq_user_skill UNIQUE (user_id, skill_name)
);

CREATE INDEX idx_user_skills_user_id ON user_skills(user_id);

-- Enable RLS
ALTER TABLE user_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_skills_select ON user_skills
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY user_skills_insert ON user_skills
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY user_skills_update ON user_skills
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY user_skills_delete ON user_skills
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE user_skills IS 'Skills extracted from resumes. Categories: programming_language, framework, tool, soft_skill, domain.';
