import { createClient } from '@supabase/supabase-js';
import type { Database } from '@jobapplyai/shared';

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_KEY ||
  // Local dev default service role key (from supabase start output)
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SEED_COMPANIES = [
  { name: 'Stripe', domain: 'stripe.com', ats_platform: 'greenhouse' as const, ats_slug: 'stripe', career_page_url: 'https://stripe.com/jobs', industry: 'Fintech' },
  { name: 'Airbnb', domain: 'airbnb.com', ats_platform: 'greenhouse' as const, ats_slug: 'airbnb', career_page_url: 'https://careers.airbnb.com', industry: 'Travel' },
  { name: 'Notion', domain: 'notion.so', ats_platform: 'greenhouse' as const, ats_slug: 'notion', career_page_url: 'https://notion.so/careers', industry: 'Productivity' },
  { name: 'Linear', domain: 'linear.app', ats_platform: 'greenhouse' as const, ats_slug: 'linear', career_page_url: 'https://linear.app/careers', industry: 'Developer Tools' },
  { name: 'Figma', domain: 'figma.com', ats_platform: 'greenhouse' as const, ats_slug: 'figma', career_page_url: 'https://figma.com/careers', industry: 'Design' },
  { name: 'Vercel', domain: 'vercel.com', ats_platform: 'lever' as const, ats_slug: 'vercel', career_page_url: 'https://vercel.com/careers', industry: 'Developer Tools' },
  { name: 'Supabase', domain: 'supabase.com', ats_platform: 'lever' as const, ats_slug: 'supabase', career_page_url: 'https://supabase.com/careers', industry: 'Developer Tools' },
  { name: 'Tailwind Labs', domain: 'tailwindcss.com', ats_platform: 'custom' as const, ats_slug: null, career_page_url: 'https://tailwindcss.com/careers', industry: 'Developer Tools' },
  { name: 'GitHub', domain: 'github.com', ats_platform: 'greenhouse' as const, ats_slug: 'github', career_page_url: 'https://github.com/about/careers', industry: 'Developer Tools' },
  { name: 'Shopify', domain: 'shopify.com', ats_platform: 'greenhouse' as const, ats_slug: 'shopify', career_page_url: 'https://shopify.com/careers', industry: 'E-commerce' },
  { name: 'Cloudflare', domain: 'cloudflare.com', ats_platform: 'greenhouse' as const, ats_slug: 'cloudflare', career_page_url: 'https://cloudflare.com/careers', industry: 'Cloud Infrastructure' },
  { name: 'Discord', domain: 'discord.com', ats_platform: 'greenhouse' as const, ats_slug: 'discord', career_page_url: 'https://discord.com/careers', industry: 'Social' },
  { name: 'Twilio', domain: 'twilio.com', ats_platform: 'greenhouse' as const, ats_slug: 'twilio', career_page_url: 'https://twilio.com/company/jobs', industry: 'Communications' },
  { name: 'Plaid', domain: 'plaid.com', ats_platform: 'greenhouse' as const, ats_slug: 'plaid', career_page_url: 'https://plaid.com/careers', industry: 'Fintech' },
  { name: 'Brex', domain: 'brex.com', ats_platform: 'greenhouse' as const, ats_slug: 'brex', career_page_url: 'https://brex.com/careers', industry: 'Fintech' },
  { name: 'Retool', domain: 'retool.com', ats_platform: 'greenhouse' as const, ats_slug: 'retool', career_page_url: 'https://retool.com/careers', industry: 'Developer Tools' },
  { name: 'Segment', domain: 'segment.com', ats_platform: 'greenhouse' as const, ats_slug: 'segment', career_page_url: 'https://segment.com/careers', industry: 'Data' },
  { name: 'Intercom', domain: 'intercom.com', ats_platform: 'greenhouse' as const, ats_slug: 'intercom', career_page_url: 'https://intercom.com/careers', industry: 'Customer Support' },
  { name: 'Gusto', domain: 'gusto.com', ats_platform: 'greenhouse' as const, ats_slug: 'gusto', career_page_url: 'https://gusto.com/about/careers', industry: 'HR Tech' },
  { name: 'Rippling', domain: 'rippling.com', ats_platform: 'greenhouse' as const, ats_slug: 'rippling', career_page_url: 'https://rippling.com/careers', industry: 'HR Tech' },
];

async function seed(): Promise<void> {
  console.log(`Seeding ${SEED_COMPANIES.length} companies into ${SUPABASE_URL}...`);

  const { data, error } = await supabase
    .from('companies')
    .upsert(SEED_COMPANIES, { onConflict: 'domain', ignoreDuplicates: true })
    .select();

  if (error) {
    console.error('Seed error:', error.message);
    process.exit(1);
  }

  console.log(`✅ Seeded ${data?.length ?? 0} companies successfully`);

  // Verify count
  const { count } = await supabase
    .from('companies')
    .select('*', { count: 'exact', head: true });

  console.log(`Total companies in database: ${count}`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
