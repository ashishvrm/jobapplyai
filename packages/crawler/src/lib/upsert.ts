import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@jobapplyai/shared';
import type { RawJob } from '@jobapplyai/shared';
import { computeDedupHash } from './dedup';

interface UpsertResult {
  inserted: number;
  updated: number;
  dedup_hashes: string[];
  errors: string[];
}

export async function upsertJobs(
  supabase: SupabaseClient<Database>,
  companyId: string,
  rawJobs: RawJob[]
): Promise<UpsertResult> {
  const result: UpsertResult = { inserted: 0, updated: 0, dedup_hashes: [], errors: [] };

  if (rawJobs.length === 0) return result;

  const rows = rawJobs.map((job) => {
    const dedup_hash = computeDedupHash(companyId, job.external_id);
    result.dedup_hashes.push(dedup_hash);
    return {
      company_id: companyId,
      external_id: job.external_id,
      title: job.title,
      description_raw: job.description_raw,
      apply_url: job.apply_url,
      location: job.location ?? null,
      posted_at: job.posted_at ?? null,
      is_active: true,
      dedup_hash,
    };
  });

  // Upsert in batches of 100 to avoid payload limits
  const BATCH_SIZE = 100;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from('jobs')
      .upsert(batch, { onConflict: 'dedup_hash', ignoreDuplicates: false });

    if (error) {
      result.errors.push(`Upsert batch ${i / BATCH_SIZE}: ${error.message}`);
    } else {
      result.inserted += batch.length;
    }
  }

  // Deactivate stale jobs: jobs from this company that are active, were NOT
  // in the current crawl, and were posted more than 30 days ago.
  // We fetch active job IDs for this company and deactivate those not in our set.
  await deactivateStaleJobs(supabase, companyId, new Set(result.dedup_hashes), result);

  return result;
}

async function deactivateStaleJobs(
  supabase: SupabaseClient<Database>,
  companyId: string,
  freshHashes: Set<string>,
  result: UpsertResult
): Promise<void> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  // Fetch currently active jobs for this company that are older than 30 days
  const { data: activeJobs, error: fetchError } = await supabase
    .from('jobs')
    .select('id, dedup_hash')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .lt('posted_at', thirtyDaysAgo);

  if (fetchError) {
    result.errors.push(`Fetch stale jobs: ${fetchError.message}`);
    return;
  }

  if (!activeJobs || activeJobs.length === 0) return;

  // Find IDs that were NOT in the current crawl
  const staleIds = activeJobs
    .filter((j) => !freshHashes.has(j.dedup_hash))
    .map((j) => j.id);

  if (staleIds.length === 0) return;

  // Deactivate in batches
  const BATCH_SIZE = 100;
  for (let i = 0; i < staleIds.length; i += BATCH_SIZE) {
    const batch = staleIds.slice(i, i + BATCH_SIZE);
    const { error: deactivateError } = await supabase
      .from('jobs')
      .update({ is_active: false })
      .in('id', batch);

    if (deactivateError) {
      result.errors.push(`Deactivate stale batch: ${deactivateError.message}`);
    }
  }
}
