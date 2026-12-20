import type { MetadataRoute } from 'next';
import { getJobSitemapJobs } from '@/features/jobs/api/jobs.api';
import type { Job } from '@/features/jobs/types/job';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];
  let jobs: Job[] = [];
  try {
    jobs = await getJobSitemapJobs();
  } catch {
    // Keep the sitemap endpoint available while the jobs API is temporarily down.
  }
  return [
    {
      url: new URL(localizedPath('vi', '/'), siteUrl).toString(),
      alternates: { languages: absoluteLanguagePaths(siteUrl, '/') },
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 1,
    },
    ...jobs.map((job) => {
      const path = `/jobs/${encodeURIComponent(job.id)}`;
      return {
        url: new URL(localizedPath('vi', path), siteUrl).toString(),
        alternates: { languages: absoluteLanguagePaths(siteUrl, path) },
        lastModified: job.publishedAt ?? job.createdAt ?? new Date(),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      };
    }),
  ];
}
