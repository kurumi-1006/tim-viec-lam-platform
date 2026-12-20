'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  Bell,
  Bookmark,
  BriefcaseBusiness,
  Building,
  FileText,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import type { SidebarNavGroup } from '@/components/app-shared';
import { ToastFeedback } from '@/components/toast-provider';
import { useAuthDialog } from '@/components/auth-dialog-provider';
import { authClient } from '@/lib/auth-client';
import { ApiError, clientApi } from '@/lib/client-api';
import { statusLabel } from '@/lib/status-labels';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { VietnamAddressSelect } from '@/components/vietnam-address-select';
import { ErrorState } from '@/components/async-state';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';

function WorkspacePending() {
	const locale = useLocale();
  return (
		<div aria-busy="true" aria-live="polite" className="space-y-5">
			<span className="sr-only">{locale === 'en' ? 'Loading workspace content' : 'Đang tải nội dung không gian làm việc'}</span>
			<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28 rounded-xl" />)}</div>
			<div className="grid gap-5 lg:grid-cols-[1.4fr_.8fr]"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div>
    </div>
  );
}

const AdminWorkspace = dynamic(() => import('@/components/admin-console').then((module) => module.AdminConsole), { loading: WorkspacePending });
const EmployerWorkspace = dynamic(() => import('@/components/employer-workspace').then((module) => module.EmployerWorkspace), { loading: WorkspacePending });
const ContractWorkspace = dynamic(() => import('@/components/contract-workspace').then((module) => module.ContractWorkspace), { loading: WorkspacePending });
const CandidateDashboardOverview = dynamic(() => import('@/components/candidate-dashboard-overview').then((module) => module.CandidateDashboardOverview), { loading: WorkspacePending });
const ChatWorkspace = dynamic(() => import('@/components/chat-workspace').then((module) => module.ChatWorkspace), { loading: WorkspacePending });
const NotificationWorkspace = dynamic(() => import('@/components/workspaces').then((module) => module.NotificationWorkspace), { loading: WorkspacePending });
const PortfolioWorkspace = dynamic(() => import('@/components/workspaces').then((module) => module.PortfolioWorkspace), { loading: WorkspacePending });
const ProposalWorkspace = dynamic(() => import('@/components/workspaces').then((module) => module.ProposalWorkspace), { loading: WorkspacePending });
const SavedJobsWorkspace = dynamic(() => import('@/components/workspaces').then((module) => module.SavedJobsWorkspace), { loading: WorkspacePending });
const AiCenterWorkspace = dynamic(() => import('@/components/ai-center-workspace').then((module) => module.AiCenterWorkspace), { loading: WorkspacePending });

type Profile = {
  id: string;
  email: string;
  displayName: string;
  activeMode: string;
  isAdmin?: boolean;
  freelancer?: {
    id: string;
    headline: string;
    bio: string;
    location: string | null;
    hourlyRate: number | null;
    skills: { skill: { name: string } }[];
    resumes: { id: string; fileName: string }[];
  };
  client?: {
    id: string;
    organizationId?: string | null;
    companyName: string;
    description: string;
    location: string | null;
    website: string | null;
    logoUrl?: string | null;
    verificationStatus?: string;
  };
  wallet?: { balance: number | string; currency: string };
};
type Row = Record<string, unknown> & {
  id: string;
  title?: string;
  status?: string;
  job?: { title: string };
  createdAt?: string;
};

const dashboardTabIds = new Set([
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

const employerDashboardTabs = new Set([
  'overview',
  'company',
  'jobs',
  'applications',
  'proposals',
  'contracts',
  'chat',
  'notifications',
  'ai',
]);

const candidateDashboardTabs = new Set([
  'overview',
  'profile',
  'portfolio',
  'saved',
  'applications',
  'proposals',
  'contracts',
  'chat',
  'notifications',
  'ai',
]);

function normalizeDashboardTab(
  tab: string | null | undefined,
  fallback: string,
  activeMode?: string,
) {
  const requested = tab ?? fallback;
  if (!dashboardTabIds.has(requested)) return 'overview';
  if (requested === 'hiring') {
    return activeMode === 'CLIENT' ? 'applications' : 'overview';
  }
  if (!activeMode) return 'overview';
  if (requested === 'admin') return requested;
  const allowedTabs = activeMode === 'CLIENT'
    ? employerDashboardTabs
    : candidateDashboardTabs;
  return allowedTabs.has(requested) ? requested : 'overview';
}

export function Dashboard({
  initialTab = 'overview',
  openCreateJob = false,
}: {
  initialTab?: string;
  openCreateJob?: boolean;
}) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openAuth } = useAuthDialog();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoadStatus, setProfileLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const isEmployer = profile?.activeMode === 'CLIENT';
  const requestedTab = normalizeDashboardTab(
    searchParams.get('tab'),
    initialTab,
    profile?.activeMode,
  );
  const tab = requestedTab;
  const [employerJobId, setEmployerJobId] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [rowsLoading, setRowsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [closeAccountDialogOpen, setCloseAccountDialogOpen] = useState(false);
  const [skills, setSkills] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyDescription, setCompanyDescription] = useState('');
  const [companyLocation, setCompanyLocation] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const call = useCallback(async function call<T>(
    path: string,
    init?: RequestInit,
  ): Promise<T> {
    try {
      return await clientApi<T>(path, init);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        const returnPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        openAuth(returnPath);
      }
      throw cause;
    }
  }, [openAuth]);
  async function loadProfile() {
    setProfileLoadStatus('loading');
    try {
      const data = await call<Profile>('/profiles/me');
      setProfile(data);
      setProfileLoadStatus('ready');
      setHeadline(data.freelancer?.headline ?? '');
      setBio(data.freelancer?.bio ?? '');
      setLocation(data.freelancer?.location ?? '');
      setSkills(
        data.freelancer?.skills?.map((x) => x.skill.name).join(', ') ?? '',
      );
      setCompanyName(data.client?.companyName ?? '');
      setCompanyDescription(data.client?.description ?? '');
      setCompanyLocation(data.client?.location ?? '');
      setCompanyWebsite(data.client?.website ?? '');
      setCompanyLogoUrl(data.client?.logoUrl ?? null);
    } catch {
      setProfileLoadStatus('error');
      setProfile(null);
      setError('');
    }
  }
  // Load the signed-in user's profile once when the dashboard mounts.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Tải đơn ứng tuyển khi mở trực tiếp URL hoặc khi chuyển tab, không chỉ khi bấm menu.
  useEffect(() => {
    if (!profile || isEmployer || tab !== 'applications') return;
    let cancelled = false;
    void call<{ items?: Row[] } | Row[]>('/applications/mine')
      .then((data) => {
        if (!cancelled) setRows(Array.isArray(data) ? data : (data.items ?? []));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to load applications.');
      })
      .finally(() => {
        if (!cancelled) setRowsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [call, isEmployer, profile, tab]);
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await call('/profiles/freelancer', {
        method: 'PATCH',
        body: JSON.stringify({
          headline,
          bio,
          location,
          skills: skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setNotice(t('profileSaved'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save profile.');
    } finally {
      setBusy(false);
    }
  }
  async function saveCompany(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const client = {
        companyName,
        description: companyDescription,
        location: companyLocation,
        website: companyWebsite || null,
      };
      const savedClient = await call<NonNullable<Profile['client']>>('/profiles/client', {
        method: 'PATCH',
        body: JSON.stringify({
          companyName: client.companyName,
          bio: client.description,
          location: client.location,
          website: client.website || undefined,
        }),
      });
      setProfile((current) => current
        ? {
            ...current,
            client: {
              ...savedClient,
              ...client,
              logoUrl: savedClient.organizationId
                ? (current.client?.logoUrl ?? null)
                : (savedClient.logoUrl ?? null),
            },
          }
        : current);
      setCompanyLogoUrl(savedClient.organizationId
        ? (profile?.client?.logoUrl ?? null)
        : (savedClient.logoUrl ?? null));
      setNotice(t('companySaved'));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to save company profile.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function uploadCompanyLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError(locale === 'en'
        ? 'Choose a PNG, JPEG, or WebP image up to 2 MB.'
        : 'Chọn ảnh PNG, JPEG hoặc WebP có dung lượng tối đa 2 MB.');
      input.value = '';
      return;
    }
    setLogoBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await call<{ logoUrl: string }>('/profiles/client/logo', {
        method: 'POST',
        body: form,
      });
      setCompanyLogoUrl(result.logoUrl);
      setProfile((current) => current?.client
        ? { ...current, client: { ...current.client, logoUrl: result.logoUrl } }
        : current);
      setNotice(locale === 'en' ? 'Company logo uploaded.' : 'Đã tải logo công ty lên.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (locale === 'en' ? 'Logo upload failed.' : 'Không thể tải logo lên.'));
    } finally {
      setLogoBusy(false);
      input.value = '';
    }
  }
  async function logout() {
    await authClient.signOut().catch(() => undefined);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }
  async function closeAccount() {
    setBusy(true);
    setError('');
    try {
      await call<{ status: string }>('/auth/account', { method: 'DELETE' });
      await authClient.signOut().catch(() => undefined);
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      router.replace('/account-closing');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to close the account.');
    } finally {
      setBusy(false);
    }
  }
  async function switchMode() {
    if (!profile) return;
    const activeMode =
      profile.activeMode === 'CLIENT' ? 'FREELANCER' : 'CLIENT';
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await call('/auth/mode', {
        method: 'POST',
        body: JSON.stringify({ mode: activeMode }),
      });
      setProfile({ ...profile, activeMode });
      window.dispatchEvent(
        new CustomEvent('timvieclam:active-mode', { detail: activeMode }),
      );
      choose('overview');
      setNotice(
        activeMode === 'CLIENT'
          ? t('modeChangedEmployer')
          : t('modeChangedCandidate'),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('modeChangeFailed'),
      );
    } finally {
      setBusy(false);
    }
  }
  const employerJobsLabel = locale === 'en' ? 'Job postings' : 'Tin tuyển dụng';
  const employerApplicationsLabel =
    locale === 'en' ? 'Candidates' : 'Hồ sơ ứng tuyển';
  const switchModeLabel = isEmployer
    ? t('switchToCandidate')
    : t('switchToEmployer');
  const managementItems: SidebarNavGroup['items'] = [];
  if (profile?.isAdmin) {
    managementItems.push({ id: 'admin', title: t('admin'), icon: <ShieldCheck /> });
  }
  const menuGroups: SidebarNavGroup[] = [
    {
      label: t('workspaceGroup'),
      items: isEmployer
        ? [
            { id: 'overview', title: t('overview'), icon: <LayoutDashboard /> },
            { id: 'company', title: t('company'), icon: <Building /> },
            { id: 'ai', title: locale === 'en' ? 'AI tools' : 'Công cụ AI', icon: <Sparkles /> },
          ]
        : [
            { id: 'overview', title: t('overview'), icon: <LayoutDashboard /> },
            { id: 'profile', title: t('profile'), icon: <UserRound /> },
            { id: 'portfolio', title: t('portfolio'), icon: <FolderKanban /> },
            { id: 'ai', title: locale === 'en' ? 'Skill development' : 'Phát triển năng lực', icon: <Sparkles /> },
          ],
    },
    {
      label: t('opportunityGroup'),
      items: isEmployer
        ? [
            { id: 'jobs', title: employerJobsLabel, icon: <BriefcaseBusiness /> },
            { id: 'applications', title: employerApplicationsLabel, icon: <FileText /> },
            { id: 'proposals', title: t('proposals'), icon: <Handshake /> },
            { id: 'contracts', title: t('contracts'), icon: <FileText /> },
          ]
        : [
            { id: 'findJobs', title: locale === 'en' ? 'Find jobs' : 'Tìm việc', icon: <BriefcaseBusiness /> },
            { id: 'saved', title: t('savedJobs'), icon: <Bookmark /> },
            { id: 'applications', title: t('applications'), icon: <FileText /> },
            { id: 'proposals', title: t('proposals'), icon: <Handshake /> },
            { id: 'contracts', title: t('contracts'), icon: <FileText /> },
          ],
    },
    {
      label: t('communicationGroup'),
      items: [
        { id: 'chat', title: t('chat'), icon: <MessageSquareText /> },
        { id: 'notifications', title: t('notifications'), icon: <Bell /> },
      ],
    },
    ...(managementItems.length > 0
      ? [{ label: t('managementGroup'), items: managementItems }]
      : []),
  ];
  const menu = menuGroups.flatMap(({ items }) => items);
  const pageTitle = menu.find((item) => item.id === tab)?.title ?? t('title');
  const roleLabel = profile
    ? isEmployer
      ? locale === 'en' ? 'Employer' : 'Nhà tuyển dụng'
      : locale === 'en' ? 'Candidate' : 'Ứng viên'
    : null;
  const pageDescriptions: Record<string, string> = {
    overview: isEmployer
      ? locale === 'en'
        ? 'Track job posts, applicants, and upcoming interviews.'
        : 'Theo dõi tin đăng, ứng viên và lịch phỏng vấn.'
      : locale === 'en'
        ? 'Review your profile, applications, and job suggestions.'
        : 'Xem hồ sơ, đơn ứng tuyển và gợi ý việc làm.',
    profile: locale === 'en'
      ? 'Update your experience, skills, and resume.'
      : 'Cập nhật kinh nghiệm, kỹ năng và CV của bạn.',
    portfolio: locale === 'en'
      ? 'Showcase selected projects and work samples.'
      : 'Giới thiệu sản phẩm và dự án tiêu biểu.',
    company: locale === 'en'
      ? 'Manage the company details candidates see.'
      : 'Cập nhật thông tin doanh nghiệp hiển thị với ứng viên.',
    jobs: locale === 'en'
      ? 'Create and manage your job posts and freelance projects.'
      : 'Tạo và quản lý tin tuyển dụng, dự án freelance.',
    saved: locale === 'en'
      ? 'Revisit the opportunities you saved.'
      : 'Xem lại những cơ hội bạn đã lưu.',
    applications: isEmployer
      ? locale === 'en'
        ? 'Review applications for each job post.'
        : 'Xem và xử lý hồ sơ theo từng tin tuyển dụng.'
      : locale === 'en'
        ? 'Track the status of applications you submitted.'
        : 'Theo dõi trạng thái các hồ sơ bạn đã gửi.',
    proposals: isEmployer
      ? locale === 'en'
        ? 'Review freelancer proposals and negotiate project terms.'
        : 'Xem đề xuất từ freelancer và thương lượng điều khoản dự án.'
      : locale === 'en'
        ? 'Track your proposals and respond to project offers.'
        : 'Theo dõi đề xuất đã gửi và phản hồi thương lượng.',
    contracts: isEmployer
      ? locale === 'en'
        ? 'Review milestones, payments, and candidate feedback.'
        : 'Theo dõi milestone, thanh toán và đánh giá ứng viên.'
      : locale === 'en'
        ? 'Track milestones, payments, and client feedback.'
        : 'Theo dõi milestone, thanh toán và đánh giá từ khách hàng.',
    chat: locale === 'en'
      ? 'Discuss work with the other party in each contract.'
      : 'Trao đổi công việc với đối tác theo từng hợp đồng.',
    notifications: locale === 'en'
      ? 'Updates about applications, contracts, and messages.'
      : 'Cập nhật về hồ sơ, hợp đồng và tin nhắn.',
    ai: locale === 'en'
      ? 'Manage AI consent and use career or hiring tools.'
      : 'Quản lý quyền AI và sử dụng công cụ nghề nghiệp hoặc tuyển dụng.',
    admin: locale === 'en'
      ? 'Manage platform users, listings, and activity.'
      : 'Quản lý người dùng, tin đăng và hoạt động nền tảng.',
  };
  const pageDescription = profile
    ? pageDescriptions[tab] ?? ''
    : locale === 'en' ? 'Loading your workspace…' : 'Đang tải không gian làm việc…';
  function choose(name: string) {
    if (name === 'findJobs') {
      router.push(`/${locale}/jobs`, { scroll: false });
      return;
    }
    const nextTab = normalizeDashboardTab(name, 'overview', profile?.activeMode);
    setNotice('');
    setError('');
    if (nextTab === 'applications' && !isEmployer) setRowsLoading(true);
    const url = new URL(window.location.href);
    if (nextTab === 'overview') url.searchParams.delete('tab');
    else url.searchParams.set('tab', nextTab);
    if (nextTab !== 'jobs') url.searchParams.delete('create');
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      router.push(nextUrl, { scroll: false });
    }
  }
  useEffect(() => {
    if (!profile) return;
    const urlTab = searchParams.get('tab');
    const requested = normalizeDashboardTab(urlTab, initialTab, profile.activeMode);
    if (requested === urlTab || (!urlTab && requested === 'overview')) return;
    const url = new URL(window.location.href);
    if (requested === 'overview') url.searchParams.delete('tab');
    else url.searchParams.set('tab', requested);
    if (requested !== 'jobs') url.searchParams.delete('create');
    router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
  }, [initialTab, profile, router, searchParams]);
  return (
    <AppShell
      navGroups={profile ? menuGroups : []}
      activeTab={tab}
      pageTitle={pageTitle}
      pageDescription={pageDescription}
      roleLabel={roleLabel}
      switchModeLabel={switchModeLabel}
      toggleSidebarLabel={t('toggleSidebar')}
      displayName={profile?.displayName || t('account')}
      email={profile?.email ?? ''}
      logoutLabel={t('logout')}
      canSwitchMode={!busy && profile !== null}
      onNavigate={choose}
      onSwitchMode={() => void switchMode()}
      onLogout={() => void logout()}
    >
        {error && <ToastFeedback message={error} type="error" />}
        {notice && <ToastFeedback message={notice} type="success" />}
        {!profile && profileLoadStatus === 'loading' && <WorkspacePending />}
        {!profile && profileLoadStatus === 'error' && <ErrorState
          title={locale === 'en' ? 'Your workspace could not be loaded' : 'Chưa tải được không gian làm việc'}
          description={locale === 'en'
            ? 'We could not retrieve your account profile. Your saved information is unchanged. Check your connection or sign in again, then retry.'
            : 'Hệ thống chưa lấy được hồ sơ tài khoản. Thông tin đã lưu vẫn được giữ nguyên. Hãy kiểm tra kết nối hoặc đăng nhập lại, sau đó thử tải lại.'}
          action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => void loadProfile()}>{locale === 'en' ? 'Retry loading' : 'Thử tải lại'}</Button><Button asChild variant="outline"><Link href={locale === 'en' ? '/en' : '/'}>{locale === 'en' ? 'Back to home' : 'Về trang chủ'}</Link></Button></div>}
        />}
        {profile && <>
        {tab === 'overview' && isEmployer && (
          <EmployerWorkspace
            tab="overview"
            preferredJobId={employerJobId}
            onSelectJob={setEmployerJobId}
            request={call}
            onNavigate={choose}
          />
        )}
        {tab === 'overview' && !isEmployer && (
          <>
            <CandidateDashboardOverview
              displayName={profile?.displayName ?? ''}
              profile={profile?.freelancer}
              request={call}
              onNavigate={choose}
            />
          </>
        )}
        {tab === 'profile' && (
          <>
            <Card className="rounded-lg shadow-none">
              <CardContent>
                <form onSubmit={saveProfile}>
                  <FieldGroup className="gap-4">
                    <Field>
                      <FieldLabel htmlFor="candidate-headline">
                        {t('headline')}
                      </FieldLabel>
                      <Input
                        id="candidate-headline"
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="candidate-bio">
                        {t('bio')}
                      </FieldLabel>
                      <Textarea
                        id="candidate-bio"
                        rows={4}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <VietnamAddressSelect
                        id="candidate-location"
                        locale={locale}
                        value={location}
                        onChange={setLocation}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="candidate-skills">
                        {t('skills')}
                      </FieldLabel>
                      <Input
                        id="candidate-skills"
                        value={skills}
                        onChange={(e) => setSkills(e.target.value)}
                      />
                    </Field>
                    <Button className="w-fit" disabled={busy}>
                      {t('save')}
                    </Button>
                  </FieldGroup>
                </form>
              </CardContent>
            </Card>
            <Card className="rounded-lg border-destructive/30 shadow-none">
                <CardHeader>
                  <CardTitle className="text-destructive">{locale === 'en' ? 'Close account' : 'Đóng tài khoản'}</CardTitle>
                  <CardDescription>
                    {locale === 'en'
                      ? 'Your sessions are revoked immediately. Uploaded resumes and saved AI data are queued for deletion. Some profile details and service-history records may be retained.'
                      : 'Các phiên đăng nhập được thu hồi ngay. CV đã tải lên và dữ liệu AI đã lưu được đưa vào hàng đợi xóa. Một số thông tin hồ sơ và lịch sử sử dụng dịch vụ có thể được lưu lại.'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button type="button" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/5" disabled={busy} onClick={() => setCloseAccountDialogOpen(true)}>
                    {locale === 'en' ? 'Request account closure' : 'Yêu cầu đóng tài khoản'}
                  </Button>
                </CardContent>
            </Card>
            <PortfolioWorkspace />
          </>
        )}
        {tab === 'portfolio' && <PortfolioWorkspace />}
        {tab === 'company' && (
          <Card className="rounded-lg shadow-none">
            <CardContent>
              {(profile?.client?.verificationStatus === 'VERIFIED' || profile?.client?.organizationId) && profile?.client && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4">
                  <div>
                    <p className="m-0 text-sm font-medium text-foreground">
                      {locale === 'en' ? 'Public employer profile' : 'Hồ sơ nhà tuyển dụng công khai'}
                    </p>
                    <p className="mb-0 mt-1 text-xs text-muted-foreground">
                      {locale === 'en' ? 'See how your company page appears to job seekers.' : 'Xem trang doanh nghiệp hiển thị với người tìm việc.'}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`${locale === 'vi' ? '' : `/${locale}`}/companies/${encodeURIComponent(profile.client.organizationId ?? profile.client.id)}`}>
                      {locale === 'en' ? 'View public profile' : 'Xem hồ sơ công khai'}
                    </Link>
                  </Button>
                </div>
              )}
              <form onSubmit={saveCompany}>
                <FieldGroup className="gap-4">
                  <Field>
                    <FieldLabel htmlFor="company-logo">
                      {locale === 'en' ? 'Company logo' : 'Logo công ty'}
                    </FieldLabel>
                    <div className="flex flex-wrap items-center gap-4">
                      <Avatar className="size-16 rounded-lg border border-border bg-muted">
                        {companyLogoUrl && <AvatarImage src={companyLogoUrl} alt={companyName} />}
                        <AvatarFallback className="rounded-lg text-lg font-semibold">
                          {companyName.trim().slice(0, 1).toLocaleUpperCase() || 'C'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Input
                          id="company-logo"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(event) => void uploadCompanyLogo(event)}
                          disabled={busy || logoBusy || !profile?.client}
                          aria-describedby="company-logo-help"
                        />
                        <p id="company-logo-help" className="m-0 text-xs text-muted-foreground">
                          {profile?.client
                            ? (locale === 'en' ? 'PNG, JPEG, or WebP · up to 2 MB' : 'PNG, JPEG hoặc WebP · tối đa 2 MB')
                            : (locale === 'en' ? 'Save the company profile first.' : 'Hãy lưu hồ sơ công ty trước.')}
                        </p>
                      </div>
                      {logoBusy && <span role="status" className="text-sm text-muted-foreground">{locale === 'en' ? 'Uploading…' : 'Đang tải lên…'}</span>}
                    </div>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="company-name">
                      {t('companyName')}
                    </FieldLabel>
                    <Input
                      id="company-name"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                      minLength={2}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="company-description">
                      {t('companyDescription')}
                    </FieldLabel>
                    <Textarea
                      id="company-description"
                      rows={4}
                      value={companyDescription}
                      onChange={(e) => setCompanyDescription(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <VietnamAddressSelect
                      id="company-location"
                      locale={locale}
                      value={companyLocation}
                      onChange={setCompanyLocation}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="company-website">
                      {t('website')}
                    </FieldLabel>
                    <Input
                      id="company-website"
                      type="url"
                      value={companyWebsite}
                      onChange={(e) => setCompanyWebsite(e.target.value)}
                    />
                  </Field>
                  <Button className="w-fit" disabled={busy}>
                    {t('saveCompany')}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        )}
        {tab === 'admin' && profile?.isAdmin && <AdminWorkspace />}
        {tab === 'admin' && profile && !profile.isAdmin && (
          <Card className="rounded-lg shadow-none" role="alert">
            <CardHeader>
              <CardTitle>{locale === 'en' ? 'No access' : 'Không có quyền truy cập'}</CardTitle>
              <CardDescription>
                {locale === 'en'
                  ? 'This workspace is available to administrators only.'
                  : 'Khu vực này chỉ dành cho quản trị viên.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={() => choose('overview')}>
                {locale === 'en' ? 'Return to overview' : 'Quay lại tổng quan'}
              </Button>
            </CardContent>
          </Card>
        )}
        {tab === 'contracts' && (
          <ContractWorkspace userId={profile?.id ?? ''} />
        )}
        {tab === 'proposals' && (
          <ProposalWorkspace
            activeMode={profile?.activeMode ?? 'FREELANCER'}
            userId={profile?.id ?? ''}
          />
        )}
        {tab === 'chat' && <ChatWorkspace userId={profile?.id ?? ''} />}
        {tab === 'saved' && <SavedJobsWorkspace />}
        {tab === 'notifications' && <NotificationWorkspace />}
        {tab === 'ai' && <AiCenterWorkspace
          locale={locale}
          mode={isEmployer ? 'CLIENT' : 'FREELANCER'}
          resumes={profile.freelancer?.resumes ?? []}
          onResumeChanged={() => void loadProfile()}
        />}
        {tab === 'hiring' && isEmployer && (
          <EmployerWorkspace
            tab="applications"
            preferredJobId={employerJobId}
            onSelectJob={setEmployerJobId}
            request={call}
            onNavigate={choose}
          />
        )}
        {tab === 'jobs' && isEmployer && (
          <EmployerWorkspace
            tab="jobs"
            openCreateJobOnMount={openCreateJob}
            preferredJobId={employerJobId}
            onSelectJob={setEmployerJobId}
            request={call}
            onNavigate={choose}
          />
        )}
        {tab === 'applications' && isEmployer && (
          <EmployerWorkspace
            tab="applications"
            preferredJobId={employerJobId}
            onSelectJob={setEmployerJobId}
            request={call}
            onNavigate={choose}
          />
        )}
        {tab === 'applications' && !isEmployer && (
          <Card className="rounded-lg shadow-none">
            <CardContent className="divide-y">
            {rowsLoading ? (
              <p className="m-0 py-2 text-sm text-muted-foreground" role="status">
                {locale === 'en' ? 'Loading your applications…' : 'Đang tải đơn ứng tuyển…'}
              </p>
            ) : rows.length ? (
              rows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-4 first:pt-0 last:pb-0"
                >
                  <div>
                    <strong>{row.title ?? row.job?.title ?? row.id}</strong>
                    <p className="mb-0 mt-1 text-sm text-muted-foreground">
                      {row.createdAt
                        ? new Date(row.createdAt).toLocaleDateString(locale)
                        : ''}
                    </p>
                  </div>
                  <span className="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">
                    {statusLabel(row.status ?? 'ACTIVE', locale)}
                  </span>
                </div>
              ))
            ) : (
              <p className="m-0 py-2 text-sm text-muted-foreground">
                {t('emptyApplications')}
              </p>
            )}
            </CardContent>
          </Card>
        )}
        </>}
      <ConfirmActionDialog
        open={closeAccountDialogOpen}
        onOpenChange={setCloseAccountDialogOpen}
        title={locale === 'en' ? 'Close your account?' : 'Đóng tài khoản?'}
        description={locale === 'en'
          ? 'You will be signed out immediately. Uploaded resumes and saved AI data are queued for deletion. Some profile details and service-history records may be retained.'
          : 'Bạn sẽ được đăng xuất ngay. CV đã tải lên và dữ liệu AI đã lưu được đưa vào hàng đợi xóa. Một số thông tin hồ sơ và lịch sử sử dụng dịch vụ có thể được lưu lại.'}
        confirmLabel={locale === 'en' ? 'Close account' : 'Đóng tài khoản'}
        cancelLabel={locale === 'en' ? 'Cancel' : 'Hủy'}
        destructive
        busy={busy}
        onConfirm={() => void closeAccount()}
      />
    </AppShell>
  );
}
