-- 015_fix_applications_columns.sql
-- Fix column name mismatch between migration 009 and application code.
-- The API/frontend code uses: method, error_message, ats_response
-- The migration defined:       apply_method, failure_reason, ats_confirmation_id

ALTER TABLE applications RENAME COLUMN apply_method TO method;
ALTER TABLE applications RENAME COLUMN failure_reason TO error_message;
ALTER TABLE applications RENAME COLUMN ats_confirmation_id TO ats_response;

-- Drop unused 'success' column — status field already tracks this
ALTER TABLE applications DROP COLUMN IF EXISTS success;

-- Update the check constraint for method to include all valid values
ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_apply_method_check;
ALTER TABLE applications ADD CONSTRAINT applications_method_check
  CHECK (method IN ('greenhouse_api', 'lever_api', 'extension', 'manual'));
