// =============================================================
// Union Types — match database CHECK constraints exactly
// =============================================================

export type ATSPlatform = 'greenhouse' | 'lever' | 'workday' | 'workable' | 'custom';
export type RemoteType = 'remote' | 'hybrid' | 'onsite' | 'unknown';
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'internship' | 'unknown';
export type SeniorityLevel = 'intern' | 'junior' | 'mid' | 'senior' | 'staff' | 'principal' | 'director' | 'vp' | 'ceo' | 'unknown';
export type Proficiency = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type ApplicationStatus = 'queued' | 'submitting' | 'submitted' | 'failed' | 'withdrawn';
export type ApplyMethod = 'greenhouse_api' | 'lever_api' | 'extension' | 'manual';
export type ParseStatus = 'pending' | 'processing' | 'done' | 'failed';
export type RemotePreference = 'remote_only' | 'hybrid_ok' | 'onsite_ok' | 'any';

// =============================================================
// Database Table Interfaces — column names match snake_case exactly
// =============================================================

export interface Company {
  id: string;
  domain: string;
  name: string;
  career_page_url: string | null;
  ats_platform: ATSPlatform | null;
  ats_slug: string | null;
  logo_url: string | null;
  employee_count: number | null;
  industry: string | null;
  last_crawled_at: string | null;
  crawl_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  company_id: string;
  external_id: string;
  title: string;
  description_raw: string | null;
  description_parsed: ParsedJobDescription | null;
  location: string | null;
  remote_type: RemoteType;
  employment_type: EmploymentType;
  seniority_level: SeniorityLevel;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  required_skills: string[];
  apply_url: string | null;
  posted_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  dedup_hash: string;
  created_at: string;
  updated_at: string;
}

export interface ParsedJobDescription {
  title: string;
  location: string;
  remote_type: RemoteType;
  employment_type: EmploymentType;
  seniority_level: SeniorityLevel;
  salary_min: number | null;
  salary_max: number | null;
  required_skills: string[];
  nice_to_have_skills: string[];
  responsibilities: string[];
  qualifications: string[];
  company_description: string | null;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  target_roles: string[];
  target_locations: string[];
  remote_preference: RemotePreference;
  salary_min: number | null;
  salary_max: number | null;
  open_to_work: boolean;
  raw_profile_text: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSkill {
  id: string;
  user_id: string;
  skill_name: string;
  category: string | null;
  proficiency: Proficiency | null;
  years_used: number | null;
  last_used_year: number | null;
  created_at: string;
}

export interface Resume {
  id: string;
  user_id: string;
  label: string;
  file_path: string;
  file_name: string | null;
  file_size_bytes: number | null;
  is_primary: boolean;
  parsed_data: ParsedResume | null;
  parse_status: ParseStatus;
  parse_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface ParsedResume {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  experience: WorkExperience[];
  education: Education[];
  certifications: string[];
  links: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
}

export interface WorkExperience {
  company: string;
  title: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string;
  skills_used: string[];
}

export interface Education {
  institution: string;
  degree: string;
  field: string;
  graduation_year: number | null;
  gpa: number | null;
}

export interface JobScore {
  id: string;
  user_id: string;
  job_id: string;
  overall_score: number;
  semantic_score: number;
  skills_score: number;
  seniority_score: number;
  location_score: number;
  salary_score: number;
  matched_skills: string[];
  missing_skills: string[];
  score_explanation: string | null;
  computed_at: string;
}

export interface TailoredResume {
  id: string;
  user_id: string;
  job_id: string;
  base_resume_id: string | null;
  content_json: ParsedResume;
  pdf_path: string | null;
  generation_status: ParseStatus;
  user_approved: boolean;
  approved_at: string | null;
  generation_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  tailored_resume_id: string | null;
  status: ApplicationStatus;
  apply_method: ApplyMethod | null;
  apply_url: string | null;
  submitted_at: string | null;
  time_to_submit_ms: number | null;
  success: boolean | null;
  failure_reason: string | null;
  ats_confirmation_id: string | null;
  created_at: string;
  updated_at: string;
}

// =============================================================
// Crawler Types
// =============================================================

export interface RawJob {
  external_id: string;
  title: string;
  description_raw: string;
  apply_url: string;
  location?: string;
  posted_at?: string;
}

export interface CrawlResult {
  company_id: string;
  jobs: RawJob[];
  errors: string[];
}
