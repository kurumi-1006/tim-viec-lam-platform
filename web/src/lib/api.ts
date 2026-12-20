// Compatibility barrel while API concerns move into feature modules.
export { api } from './http';
export { formatMoney } from './format';
export { getJob, getJobs, getJobPage, getJobSummary, getJobSitemapJobs, JobApiError } from '@/features/jobs/api/jobs.api';
export type { Job } from '@/features/jobs/types/job';
