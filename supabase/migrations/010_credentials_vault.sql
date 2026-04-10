-- 010_credentials_vault.sql
-- AES-256-GCM encrypted site credentials — never store plaintext passwords

CREATE TABLE credentials_vault (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  site_domain  TEXT NOT NULL,
  username     TEXT,
  password_enc TEXT NOT NULL,
  iv           TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT uq_user_site_credential UNIQUE (user_id, site_domain)
);

CREATE INDEX idx_credentials_vault_user_id ON credentials_vault(user_id);

-- Enable RLS
ALTER TABLE credentials_vault ENABLE ROW LEVEL SECURITY;

CREATE POLICY credentials_vault_select ON credentials_vault
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY credentials_vault_insert ON credentials_vault
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY credentials_vault_update ON credentials_vault
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY credentials_vault_delete ON credentials_vault
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE credentials_vault IS 'Client-side AES-256-GCM encrypted credentials. Server NEVER sees plaintext passwords.';
