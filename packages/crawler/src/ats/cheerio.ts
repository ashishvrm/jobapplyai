import * as cheerio from 'cheerio';
import { createHash } from 'crypto';
import type { Company, RawJob } from '@jobapplyai/shared';

const MAX_JOBS = 50;
const JOB_LINK_PATTERNS = /job|career|position|opening|vacanc|role|hiring|apply/i;

export async function crawlCustom(company: Company): Promise<RawJob[]> {
  if (!company.career_page_url) {
    throw new Error(`Company ${company.domain} missing career_page_url for custom crawl`);
  }

  // Fetch the career page
  const res = await fetch(company.career_page_url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; JobApplyAI/1.0)',
      Accept: 'text/html',
    },
  });

  if (!res.ok) {
    throw new Error(`[Custom] ${company.domain} career page failed: ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const baseUrl = new URL(company.career_page_url);

  // Find job listing links
  const jobLinks: { url: string; text: string }[] = [];
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().trim();

    if (JOB_LINK_PATTERNS.test(href) || JOB_LINK_PATTERNS.test(text)) {
      try {
        const fullUrl = new URL(href, baseUrl.origin).href;
        // Skip anchors, mailto, javascript, and the career page itself
        if (
          fullUrl.startsWith('http') &&
          fullUrl !== company.career_page_url &&
          !fullUrl.includes('#') &&
          !fullUrl.startsWith('mailto:') &&
          !fullUrl.startsWith('javascript:')
        ) {
          jobLinks.push({ url: fullUrl, text });
        }
      } catch {
        // Invalid URL, skip
      }
    }
  });

  // Deduplicate links by URL
  const uniqueLinks = [...new Map(jobLinks.map((l) => [l.url, l])).values()].slice(0, MAX_JOBS);

  // Fetch each job page
  const jobs: RawJob[] = [];
  for (const link of uniqueLinks) {
    try {
      const jobRes = await fetch(link.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; JobApplyAI/1.0)',
          Accept: 'text/html',
        },
      });

      if (!jobRes.ok) continue;

      const jobHtml = await jobRes.text();
      const job$ = cheerio.load(jobHtml);

      // Extract title from page
      const title =
        job$('h1').first().text().trim() ||
        job$('title').text().trim() ||
        link.text ||
        'Unknown Position';

      // Extract body text
      const descriptionRaw =
        job$('main').text().trim() ||
        job$('[role="main"]').text().trim() ||
        job$('article').text().trim() ||
        job$('body').text().trim();

      const externalId = createHash('sha256').update(link.url).digest('hex');

      jobs.push({
        external_id: externalId,
        title,
        description_raw: descriptionRaw.slice(0, 50000), // Cap at 50KB
        apply_url: link.url,
      });

      // 200ms delay to be polite
      await new Promise((resolve) => setTimeout(resolve, 200));
    } catch (err) {
      console.warn(`[Custom] Failed to fetch ${link.url}: ${err}`);
    }
  }

  return jobs;
}
