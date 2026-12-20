import { Dashboard } from '@/components/dashboard';

const dashboardTabs = new Set([
  'overview',
  'profile',
  'portfolio',
  'company',
  'jobs',
  'saved',
  'applications',
  'proposals',
  'contracts',
  'chat',
  'notifications',
  'ai',
  'hiring',
  'admin',
]);

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; create?: string }>;
}) {
  const { tab, create } = await searchParams;
  const initialTab =
    tab && dashboardTabs.has(tab)
      ? tab === 'hiring'
        ? 'applications'
        : tab
      : 'overview';

  return (
    <Dashboard
      initialTab={initialTab}
      openCreateJob={initialTab === 'jobs' && create === 'job'}
    />
  );
}
