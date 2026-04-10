import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  Company,
  Job,
  Profile,
  UserSkill,
  Resume,
  JobScore,
  TailoredResume,
  Application,
} from './types';

// =============================================================
// Supabase Database Type — maps table names to row types
// =============================================================

export interface Database {
  public: {
    Tables: {
      companies: {
        Row: Company;
        Insert: Partial<Company> & Pick<Company, 'domain' | 'name'>;
        Update: Partial<Company>;
      };
      jobs: {
        Row: Job;
        Insert: Partial<Job> & Pick<Job, 'company_id' | 'external_id' | 'title' | 'dedup_hash'>;
        Update: Partial<Job>;
      };
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & Pick<Profile, 'id'>;
        Update: Partial<Profile>;
      };
      user_skills: {
        Row: UserSkill;
        Insert: Partial<UserSkill> & Pick<UserSkill, 'user_id' | 'skill_name'>;
        Update: Partial<UserSkill>;
      };
      resumes: {
        Row: Resume;
        Insert: Partial<Resume> & Pick<Resume, 'user_id' | 'label' | 'file_path'>;
        Update: Partial<Resume>;
      };
      job_scores: {
        Row: JobScore;
        Insert: Partial<JobScore> & Pick<JobScore, 'user_id' | 'job_id'>;
        Update: Partial<JobScore>;
      };
      tailored_resumes: {
        Row: TailoredResume;
        Insert: Partial<TailoredResume> & Pick<TailoredResume, 'user_id' | 'job_id' | 'content_json'>;
        Update: Partial<TailoredResume>;
      };
      applications: {
        Row: Application;
        Insert: Partial<Application> & Pick<Application, 'user_id' | 'job_id'>;
        Update: Partial<Application>;
      };
      credentials_vault: {
        Row: {
          id: string;
          user_id: string;
          site_domain: string;
          username: string | null;
          password_enc: string;
          iv: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          site_domain: string;
          username?: string | null;
          password_enc: string;
          iv: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<{
          id: string;
          user_id: string;
          site_domain: string;
          username: string | null;
          password_enc: string;
          iv: string;
          created_at: string;
          updated_at: string;
        }>;
      };
    };
    Functions: {
      search_jobs: {
        Args: {
          query_text?: string | null;
          query_embedding?: number[] | null;
          filter_remote?: string | null;
          filter_seniority?: string | null;
          filter_location?: string | null;
          result_limit?: number;
          result_offset?: number;
        };
        Returns: {
          id: string;
          title: string;
          company_name: string;
          company_logo: string | null;
          location: string | null;
          remote_type: string;
          seniority_level: string;
          salary_min: number | null;
          salary_max: number | null;
          salary_currency: string;
          apply_url: string | null;
          posted_at: string | null;
          similarity: number;
        }[];
      };
    };
  };
}

// =============================================================
// Client Factory
// =============================================================

export function createSupabaseClient(
  url: string,
  key: string
): SupabaseClient<Database> {
  return createClient<Database>(url, key, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
    },
  });
}

export function createSupabaseServiceClient(
  url: string,
  serviceKey: string
): SupabaseClient<Database> {
  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
