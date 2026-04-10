import { createClient } from '@supabase/supabase-js';
import type { Database, Company } from '@jobapplyai/shared';
import { crawlGreenhouse } from './ats/greenhouse';
import { crawlLever } from './ats/lever';
import { crawlWorkable } from './ats/workable';
import { crawlCustom } from './ats/cheerio';
import { upsertJobs } from './lib/upsert';

// =============================================================
// Configuration
// =============================================================

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const BATCH_INDEX = parseInt(process.env.BATCH_INDEX || '0', 10);
const BATCH_TOTAL = parseInt(process.env.BATCH_TOTAL || '1', 10);
const CONCURRENCY_LIMIT = 3;
const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY');
  process.exit(1);
}

const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// =============================================================
// Crawler dispatch
// =============================================================

async function crawlCompany(company: Company): Promise<{ jobs_found: number; inserted: number; errors: string[] }> {
  let rawJobs;

  switch (company.ats_platform) {
    case 'greenhouse':
      rawJobs = await crawlGreenhouse(company);
      break;
    case 'lever':
      rawJobs = await crawlLever(company);
      break;
    case 'workable':
      rawJobs = await crawlWorkable(company);
      break;
    case 'custom':
      rawJobs = await crawlCustom(company);
      break;
    case 'workday':
      // Workday requires browser session cookies — skip in GitHub Actions
      console.log(`[Skip] ${company.domain}: Workday crawling not supported in Actions`);
      return { jobs_found: 0, inserted: 0, errors: [] };
    default:
      console.warn(`[Skip] ${company.domain}: Unknown ATS platform "${company.ats_platform}"`);
      return { jobs_found: 0, inserted: 0, errors: [`Unknown ATS: ${company.ats_platform}`] };
  }

  const result = await upsertJobs(supabase, company.id, rawJobs);

  return {
    jobs_found: rawJobs.length,
    inserted: result.inserted,
    errors: result.errors,
  };
}

// =============================================================
// Concurrency limiter
// =============================================================

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const currentIndex = index++;
      await fn(items[currentIndex]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
}

// =============================================================
// Main
// =============================================================

async function main(): Promise<void> {
  const startTime = Date.now();
  console.log(`[Crawler] Starting batch ${BATCH_INDEX}/${BATCH_TOTAL} at ${new Date().toISOString()}`);

  // Set a hard timeout
  const timeoutHandle = setTimeout(() => {
    console.error(`[Crawler] Hard timeout reached (${TIMEOUT_MS / 1000}s). Exiting.`);
    process.exit(1);
  }, TIMEOUT_MS);

  try {
    // Fetch all companies (except Workday — handled separately)
    const { data: allCompanies, error } = await supabase
      .from('companies')
      .select('*')
      .neq('ats_platform', 'workday')
      .order('id');

    if (error) {
      console.error(`[Crawler] Failed to fetch companies: ${error.message}`);
      process.exit(1);
    }

    if (!allCompanies || allCompanies.length === 0) {
      console.log('[Crawler] No companies found. Run seed-companies.ts first.');
      return;
    }

    // Shard companies across batches
    const shard = allCompanies.filter((_, i) => i % BATCH_TOTAL === BATCH_INDEX);
    console.log(`[Crawler] Processing ${shard.length} companies (of ${allCompanies.length} total)`);

    let totalJobs = 0;
    let successCount = 0;
    let failCount = 0;

    await runWithConcurrency(shard, CONCURRENCY_LIMIT, async (company) => {
      const companyStart = Date.now();
      try {
        const result = await crawlCompany(company);
        totalJobs += result.jobs_found;

        // Update company crawl status
        await supabase
          .from('companies')
          .update({ last_crawled_at: new Date().toISOString(), crawl_error: null })
          .eq('id', company.id);

        successCount++;
        console.log(
          JSON.stringify({
            company: company.domain,
            ats: company.ats_platform,
            jobs_found: result.jobs_found,
            inserted: result.inserted,
            errors: result.errors,
            duration_ms: Date.now() - companyStart,
          })
        );
      } catch (err) {
        failCount++;
        const errorMsg = err instanceof Error ? err.message : String(err);

        // Update company with error
        await supabase
          .from('companies')
          .update({ crawl_error: errorMsg })
          .eq('id', company.id);

        console.error(
          JSON.stringify({
            company: company.domain,
            ats: company.ats_platform,
            error: errorMsg,
            duration_ms: Date.now() - companyStart,
          })
        );
      }
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`[Crawler] Batch ${BATCH_INDEX} complete in ${elapsed}s: ${successCount} success, ${failCount} failed, ${totalJobs} total jobs`);
  } finally {
    clearTimeout(timeoutHandle);
  }
}

main().catch((err) => {
  console.error('[Crawler] Fatal error:', err);
  process.exit(1);
});
