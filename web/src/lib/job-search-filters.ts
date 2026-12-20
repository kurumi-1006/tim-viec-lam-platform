export const JOB_FILTER_KEYS = [
  'q',
  'location',
  'skill',
  'category',
  'employmentType',
  'type',
  'workArrangement',
  'currency',
  'amountMin',
  'amountMax',
  'isRemote',
  'salaryMin',
  'salaryMax',
] as const;

export function parseJobSearchFilters(
  params: Record<string, string | string[] | undefined>,
) {
  const filters: Record<string, string> = {};
  for (const key of JOB_FILTER_KEYS) {
    const value = params[key];
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed && trimmed !== 'all') filters[key] = trimmed;
  }

  return filters;
}
