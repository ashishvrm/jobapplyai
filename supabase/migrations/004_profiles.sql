-- 004_profiles.sql
-- User profiles with embedding for semantic matching

CREATE TABLE profiles (
  id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name         TEXT,
  email             TEXT,
  phone             TEXT,
  location          TEXT,
  linkedin_url      TEXT,
  github_url        TEXT,
  portfolio_url     TEXT,
  target_roles      JSONB DEFAULT '[]',
  target_locations  JSONB DEFAULT '[]',
  remote_preference TEXT CHECK (remote_preference IN ('remote_only', 'hybrid_ok', 'onsite_ok', 'any')) DEFAULT 'any',
  salary_min        INT,
  salary_max        INT,
  open_to_work      BOOLEAN DEFAULT true,
  embedding         extensions.vector(768),
  raw_profile_text  TEXT,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY profiles_select ON profiles
  FOR SELECT USING (auth.uid() = id);

-- Users can insert their own profile
CREATE POLICY profiles_insert ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY profiles_update ON profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can delete their own profile
CREATE POLICY profiles_delete ON profiles
  FOR DELETE USING (auth.uid() = id);

COMMENT ON TABLE profiles IS 'User profiles with job preferences and embedding for semantic matching.';
