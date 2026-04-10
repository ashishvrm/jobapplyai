import type { Company, RawJob } from '@jobapplyai/shared';

const BASE_URL = 'https://boards-api.greenhouse.io/v1/boards';

interface GreenhouseJob {
  id: number;
  title: string;
  location: { name: string };
  absolute_url: string;
  updated_at: string;
}

interface GreenhouseJobDetail {
  id: number;
  content: string; // HTML body
}

interface GreenhouseListResponse {
  jobs: GreenhouseJob[];
}

export async function crawlGreenhouse(company: Company): Promise<RawJob[]> {
  if (!company.ats_slug) {
    throw new Error(`Company ${company.domain} missing ats_slug for Greenhouse`);
  }

  // Fetch job listing
  const listUrl = `${BASE_URL}/${company.ats_slug}/jobs`;
  const listRes = await fetch(listUrl);

  if (listRes.status === 404) {
    console.warn(`[Greenhouse] 404 for ${company.ats_slug} — company may no longer use Greenhouse`);
    return [];
  }

  if (!listRes.ok) {
    throw new Error(`[Greenhouse] ${company.ats_slug} list failed: ${listRes.status} ${listRes.statusText}`);
  }

  const data: GreenhouseListResponse = await listRes.json();
  const jobs: RawJob[] = [];

  // Fetch detail for each job with rate limiting
  for (const job of data.jobs) {
    try {
      const detailUrl = `${BASE_URL}/${company.ats_slug}/jobs/${job.id}`;
      const detailRes = await fetch(detailUrl);

      let descriptionRaw = '';
      if (detailRes.ok) {
        const detail: GreenhouseJobDetail = await detailRes.json();
        descriptionRaw = detail.content || '';
      }

      jobs.push({
        external_id: String(job.id),
        title: job.title,
        description_raw: descriptionRaw,
        apply_url: job.absolute_url,
        location: job.location?.name,
        posted_at: job.updated_at,
      });

      // 100ms delay between detail fetches to avoid rate limiting
      await sleep(100);
    } catch (err) {
      console.warn(`[Greenhouse] Failed to fetch detail for job ${job.id}: ${err}`);
    }
  }

  return jobs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
