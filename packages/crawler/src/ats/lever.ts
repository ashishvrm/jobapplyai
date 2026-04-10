import type { Company, RawJob } from '@jobapplyai/shared';

const BASE_URL = 'https://api.lever.co/v0/postings';

interface LeverPosting {
  id: string;
  text: string;
  categories: {
    location?: string;
    team?: string;
    commitment?: string;
  };
  applyUrl: string;
  descriptionPlain: string;
  createdAt: number; // Unix timestamp in milliseconds
}

export async function crawlLever(company: Company): Promise<RawJob[]> {
  if (!company.ats_slug) {
    throw new Error(`Company ${company.domain} missing ats_slug for Lever`);
  }

  const url = `${BASE_URL}/${company.ats_slug}?mode=json&limit=250`;
  const res = await fetch(url);

  if (res.status === 404) {
    console.warn(`[Lever] 404 for ${company.ats_slug} — company may no longer use Lever`);
    return [];
  }

  if (!res.ok) {
    throw new Error(`[Lever] ${company.ats_slug} failed: ${res.status} ${res.statusText}`);
  }

  const postings: LeverPosting[] = await res.json();

  return postings.map((posting) => ({
    external_id: posting.id,
    title: posting.text,
    description_raw: posting.descriptionPlain || '',
    apply_url: posting.applyUrl,
    location: posting.categories?.location,
    posted_at: new Date(posting.createdAt).toISOString(),
  }));
}
