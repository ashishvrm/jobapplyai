import type { Company, RawJob } from '@jobapplyai/shared';

const BASE_URL = 'https://apply.workable.com/api/v3/accounts';

interface WorkableJob {
  id: string;
  title: string;
  shortcode: string;
  location: {
    city?: string;
    region?: string;
    country?: string;
  };
  description?: string;
  published_on?: string;
  url?: string;
}

interface WorkableResponse {
  results: WorkableJob[];
  nextPage?: string;
}

export async function crawlWorkable(company: Company): Promise<RawJob[]> {
  if (!company.ats_slug) {
    throw new Error(`Company ${company.domain} missing ats_slug for Workable`);
  }

  const url = `${BASE_URL}/${company.ats_slug}/jobs`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '', location: [], department: [], worktype: [] }),
  });

  if (res.status === 404) {
    console.warn(`[Workable] 404 for ${company.ats_slug} — company may no longer use Workable`);
    return [];
  }

  if (!res.ok) {
    throw new Error(`[Workable] ${company.ats_slug} failed: ${res.status} ${res.statusText}`);
  }

  const data: WorkableResponse = await res.json();
  const jobs = data.results || [];

  return jobs.map((job) => {
    const locationParts = [job.location?.city, job.location?.region, job.location?.country]
      .filter(Boolean);

    return {
      external_id: job.shortcode || job.id,
      title: job.title,
      description_raw: job.description || '',
      apply_url: job.url || `https://apply.workable.com/${company.ats_slug}/j/${job.shortcode}/`,
      location: locationParts.length > 0 ? locationParts.join(', ') : undefined,
      posted_at: job.published_on,
    };
  });
}
