-- 013_storage_buckets.sql
-- Supabase Storage buckets for resume files

-- Create storage buckets (skip if already exists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('resumes', 'resumes', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tailored-resumes', 'tailored-resumes', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- RLS policies for 'resumes' bucket
-- Users can upload to their own folder: resumes/{user_id}/*
CREATE POLICY storage_resumes_insert ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- Users can read their own files
CREATE POLICY storage_resumes_select ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- Users can update their own files
CREATE POLICY storage_resumes_update ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- Users can delete their own files
CREATE POLICY storage_resumes_delete ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

-- RLS policies for 'tailored-resumes' bucket
CREATE POLICY storage_tailored_resumes_insert ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'tailored-resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

CREATE POLICY storage_tailored_resumes_select ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'tailored-resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

CREATE POLICY storage_tailored_resumes_update ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'tailored-resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );

CREATE POLICY storage_tailored_resumes_delete ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'tailored-resumes'
    AND auth.uid()::TEXT = (storage.foldername(name))[1]
  );
