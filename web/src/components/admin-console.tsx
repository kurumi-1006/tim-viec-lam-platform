'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { ToastFeedback } from '@/components/toast-provider';
import { DetailContent } from '@/components/admin-detail-content';
import { AdminOverviewPanel } from '@/components/admin-overview-panel';
import { AdminRecordTable } from '@/components/admin-record-table';
import { FilterSelect } from '@/components/admin-filter-select';
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  FileClock,
  Flag,
  GraduationCap,
  LayoutDashboard,
  LoaderCircle,
  Search,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { clientApi } from '@/lib/client-api';

export type AdminSection =
  | 'overview'
  | 'jobs'
  | 'users'
  | 'companies'
  | 'reports'
  | 'learning'
  | 'finance'
  | 'activity'
  | 'closures';
export type AdminRow = Record<string, unknown> & { id: string };
export type AdminRowAction = { label: string; primary: boolean; alias?: boolean; edit?: boolean; map?: boolean };

export type PageData = {
  items: AdminRow[];
  page: number;
  limit: number;
  total: number;
  pages: number;
};
type DraftPathStep = {
  id?: string;
  position: number;
  skillId: string;
  resourceId: string;
  title: string;
  objective: string;
  estimatedMinutes: string;
};
export type Overview = {
  totals: {
    users: number;
    activeUsers: number;
    openJobs: number;
    draftJobs: number;
    pausedJobs: number;
    applications: number;
    activeContracts: number;
  };
  queues: {
    pendingReports: number;
    pendingClientVerifications: number;
    pendingOrganizationVerifications: number;
    accountClosures: number;
  };
  trends: { date: string; users: number; jobs: number; applications: number }[];
  recentActivity: AdminRow[];
};
export type PendingAction = {
  title: string;
  description: string;
  path: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body: Record<string, unknown>;
  onDone?: () => void;
};

export const messages = {
  vi: {
    title: 'Quản trị Tìm Việc Làm',
    description: 'Theo dõi hoạt động và xử lý dữ liệu vận hành của nền tảng.',
    overview: 'Tổng quan',
    jobs: 'Tin tuyển dụng',
    users: 'Người dùng',
    companies: 'Doanh nghiệp',
    reports: 'Báo cáo',
    learning: 'Phát triển năng lực',
    finance: 'Tài chính',
    activity: 'Nhật ký hoạt động',
    closures: 'Đóng tài khoản',
    totalUsers: 'Tổng người dùng',
    activeUsers: 'Đang hoạt động',
    openJobs: 'Tin đang tuyển',
    draftJobs: 'Tin nháp',
    pausedJobs: 'Tin tạm dừng',
    applications: 'Hồ sơ ứng tuyển',
    contracts: 'Hợp đồng hoạt động',
    pendingReports: 'Báo cáo cần xem',
    pendingCompanies: 'Hồ sơ chờ xác minh',
    closureQueue: 'Yêu cầu đóng tài khoản',
    activityTrend: 'Hoạt động 14 ngày gần đây',
    recentActivity: 'Thao tác quản trị gần đây',
    queues: 'Hàng đợi cần xử lý',
    search: 'Tìm theo tên, email hoặc nội dung',
    status: 'Trạng thái',
    allStatuses: 'Tất cả trạng thái',
    category: 'Loại tin',
    allCategories: 'Tất cả loại tin',
    profileType: 'Hồ sơ doanh nghiệp',
    organizationType: 'Tổ chức',
    targetType: 'Đối tượng',
    allTargets: 'Tất cả đối tượng',
    records: 'kết quả',
    previous: 'Trước',
    next: 'Sau',
    view: 'Chi tiết',
    actions: 'Thao tác',
    created: 'Ngày tạo',
    name: 'Tên',
    email: 'Email',
    employer: 'Doanh nghiệp',
    statusLabel: 'Trạng thái',
    titleLabel: 'Tiêu đề',
    details: 'Thông tin chi tiết',
    close: 'Đóng',
    noData: 'Chưa có dữ liệu phù hợp.',
    loading: 'Đang tải dữ liệu…',
    loadError: 'Không thể tải dữ liệu. Hãy thử lại.',
    retry: 'Thử lại',
    approve: 'Mở tin',
    remove: 'Gỡ tin',
    suspend: 'Khóa tài khoản',
    reactivate: 'Mở khóa',
    verify: 'Xác minh',
    reject: 'Từ chối',
    review: 'Đã xử lý',
    dismiss: 'Bỏ qua',
    publish: 'Xuất bản',
    archive: 'Lưu trữ',
    activate: 'Kích hoạt',
    deactivate: 'Ngừng sử dụng',
    create: 'Tạo mới',
    save: 'Lưu thay đổi',
    cancel: 'Hủy',
    reason: 'Lý do thao tác',
    reasonHint: 'Ghi lý do để lưu vào nhật ký kiểm toán.',
    note: 'Ghi chú xử lý báo cáo',
    confirmAction: 'Xác nhận thao tác',
    requiredReason: 'Vui lòng nhập lý do (ít nhất 3 ký tự).',
    actionDone: 'Đã cập nhật dữ liệu.',
    actionError: 'Không thể thực hiện thao tác.',
    jobsHint: 'Tìm kiếm, xem lịch sử và quản lý trạng thái tin.',
    usersHint:
      'Thông tin định danh cần thiết; không hiển thị CV hoặc nội dung riêng tư.',
    companiesHint: 'Xác minh hồ sơ doanh nghiệp và tổ chức.',
    reportsHint: 'Xem đối tượng được báo cáo, xử lý hoặc loại bỏ báo cáo.',
    learningHint:
      'Quản lý danh mục nghề nghiệp và tài nguyên học tập đã tuyển chọn.',
    financeHint:
      'Chỉ xem payment và sổ giao dịch. Không thể sửa số dư hoặc hoàn tiền.',
    activityHint: 'Nhật ký bất biến của các thao tác có quyền quản trị.',
    closuresHint:
      'Worker tự retry yêu cầu lỗi; khu vực này chỉ theo dõi trạng thái.',
    skills: 'Kỹ năng',
    occupations: 'Nghề nghiệp',
    paths: 'Lộ trình học',
    resources: 'Tài nguyên',
    payments: 'Thanh toán',
    ledger: 'Sổ giao dịch',
    all: 'Tất cả',
    active: 'Đang dùng',
    inactive: 'Ngừng dùng',
    draft: 'Bản nháp',
    published: 'Đã xuất bản',
    pending: 'Chờ xử lý',
    reviewed: 'Đã xem',
    dismissed: 'Đã bỏ qua',
    target: 'Đối tượng được báo cáo',
    reasonLabel: 'Lý do',
    reporter: 'Người gửi báo cáo',
    accountStatus: 'Trạng thái tài khoản',
    companyStatus: 'Trạng thái xác minh',
    paymentStatus: 'Trạng thái thanh toán',
    sandbox: 'Stripe sandbox',
    readOnly: 'Chỉ xem',
    pages: 'trang',
    lastAttempt: 'Số lần thử',
    nextRetry: 'Lần thử tiếp theo',
    systemWillRetry: 'Hệ thống sẽ tự thử lại',
    filterAll: 'Tất cả',
    createSkill: 'Thêm kỹ năng',
    createOccupation: 'Thêm nghề nghiệp',
    skillName: 'Tên kỹ năng',
    code: 'Mã nghề nghiệp',
    slug: 'Slug',
    vietnameseName: 'Tên tiếng Việt',
    englishName: 'Tên tiếng Anh',
    entryId: 'Mã',
    date: 'Thời gian',
    amount: 'Số tiền',
    type: 'Loại',
    addAlias: 'Thêm tên gọi khác',
  },
  en: {
    title: 'Tìm Việc Làm administration',
    description: 'Monitor platform activity and manage operational data.',
    overview: 'Overview',
    jobs: 'Job posts',
    users: 'Users',
    companies: 'Employers',
    reports: 'Reports',
    learning: 'Career growth',
    finance: 'Finance',
    activity: 'Activity log',
    closures: 'Account closures',
    totalUsers: 'Total users',
    activeUsers: 'Active users',
    openJobs: 'Open jobs',
    draftJobs: 'Draft jobs',
    pausedJobs: 'Paused jobs',
    applications: 'Applications',
    contracts: 'Active contracts',
    pendingReports: 'Reports to review',
    pendingCompanies: 'Profiles to verify',
    closureQueue: 'Account closure requests',
    activityTrend: 'Activity over the last 14 days',
    recentActivity: 'Recent admin activity',
    queues: 'Queues to review',
    search: 'Search name, email, or content',
    status: 'Status',
    allStatuses: 'All statuses',
    category: 'Job type',
    allCategories: 'All types',
    profileType: 'Employer profiles',
    organizationType: 'Organizations',
    targetType: 'Target',
    allTargets: 'All targets',
    records: 'results',
    previous: 'Previous',
    next: 'Next',
    view: 'Details',
    actions: 'Actions',
    created: 'Created',
    name: 'Name',
    email: 'Email',
    employer: 'Employer',
    statusLabel: 'Status',
    titleLabel: 'Title',
    details: 'Details',
    close: 'Close',
    noData: 'No matching records.',
    loading: 'Loading data…',
    loadError: 'Could not load data. Try again.',
    retry: 'Retry',
    approve: 'Open job',
    remove: 'Remove job',
    suspend: 'Suspend account',
    reactivate: 'Reactivate',
    verify: 'Verify',
    reject: 'Reject',
    review: 'Mark reviewed',
    dismiss: 'Dismiss',
    publish: 'Publish',
    archive: 'Archive',
    activate: 'Activate',
    deactivate: 'Deactivate',
    create: 'Create',
    save: 'Save changes',
    cancel: 'Cancel',
    reason: 'Reason for this action',
    reasonHint: 'A reason is required and will be saved to the audit log.',
    note: 'Report handling note',
    confirmAction: 'Confirm action',
    requiredReason: 'Enter a reason with at least 3 characters.',
    actionDone: 'Changes saved.',
    actionError: 'Could not complete this action.',
    jobsHint: 'Search job posts, review their history, and manage status.',
    usersHint:
      'Only necessary identity details are shown; resumes and private content are excluded.',
    companiesHint: 'Verify employer profiles and organizations.',
    reportsHint:
      'Inspect the reported target and resolve or dismiss each report.',
    learningHint: 'Manage career taxonomy and curated learning resources.',
    financeHint:
      'Payments and ledger are read-only. Balances and refunds cannot be changed.',
    activityHint: 'Immutable record of privileged administrative actions.',
    closuresHint:
      'The worker retries failed requests automatically; this section is read-only.',
    skills: 'Skills',
    occupations: 'Occupations',
    paths: 'Learning paths',
    resources: 'Resources',
    payments: 'Payments',
    ledger: 'Ledger',
    all: 'All',
    active: 'Active',
    inactive: 'Inactive',
    draft: 'Draft',
    published: 'Published',
    pending: 'Pending',
    reviewed: 'Reviewed',
    dismissed: 'Dismissed',
    target: 'Reported target',
    reasonLabel: 'Reason',
    reporter: 'Reported by',
    accountStatus: 'Account status',
    companyStatus: 'Verification status',
    paymentStatus: 'Payment status',
    sandbox: 'Stripe sandbox',
    readOnly: 'Read only',
    pages: 'pages',
    lastAttempt: 'Attempts',
    nextRetry: 'Next retry',
    systemWillRetry: 'The system will retry automatically',
    filterAll: 'All',
    createSkill: 'Add skill',
    createOccupation: 'Add occupation',
    skillName: 'Skill name',
    code: 'Occupation code',
    slug: 'Slug',
    vietnameseName: 'Vietnamese name',
    englishName: 'English name',
    entryId: 'ID',
    date: 'Date',
    amount: 'Amount',
    type: 'Type',
    addAlias: 'Add alias',
  },
} as const;


const sectionIcons: Record<AdminSection, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  jobs: BriefcaseBusiness,
  users: Users,
  companies: Building2,
  reports: Flag,
  learning: GraduationCap,
  finance: CircleDollarSign,
  activity: Activity,
  closures: FileClock,
};

const toText = (value: unknown) => (typeof value === 'string' ? value : '');
const nested = (value: unknown) =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
export type AdminCopy = (typeof messages)['vi'] | (typeof messages)['en'];

const pageSize = 10;

export function AdminConsole() {
  const locale = useLocale();
  const copy = messages[locale === 'en' ? 'en' : 'vi'];
  const [section, setSection] = useState<AdminSection>('overview');
  const [learningKind, setLearningKind] = useState<
    'skills' | 'occupations' | 'paths' | 'resources'
  >('skills');
  const [financeKind, setFinanceKind] = useState<'payments' | 'ledger'>(
    'payments',
  );
  const [companyType, setCompanyType] = useState<
    'CLIENT_PROFILE' | 'ORGANIZATION'
  >('CLIENT_PROFILE');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [overviewFrom, setOverviewFrom] = useState('');
  const [overviewTo, setOverviewTo] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<AdminRow | null>(null);
  const [detail, setDetail] = useState<AdminRow | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [reason, setReason] = useState('');
  const [extra, setExtra] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftCode, setDraftCode] = useState('');
  const [draftSlug, setDraftSlug] = useState('');
  const [draftViName, setDraftViName] = useState('');
  const [draftEnName, setDraftEnName] = useState('');
  const [draftCategory, setDraftCategory] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftProvider, setDraftProvider] = useState('');
  const [draftResourceType, setDraftResourceType] = useState('COURSE');
  const [draftLanguage, setDraftLanguage] = useState('vi');
  const [draftIsFree, setDraftIsFree] = useState(true);
  const [draftTargetOccupationId, setDraftTargetOccupationId] = useState('');
  const [draftPathSteps, setDraftPathSteps] = useState<DraftPathStep[]>([]);
  const [availableSkills, setAvailableSkills] = useState<AdminRow[]>([]);
  const [availableResources, setAvailableResources] = useState<AdminRow[]>([]);
  const [availableOccupations, setAvailableOccupations] = useState<AdminRow[]>(
    [],
  );
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const endpoint = useMemo(() => {
    if (section === 'learning')
      return `/admin/catalog/${learningKind === 'paths' ? 'learning-paths' : learningKind}`;
    if (section === 'finance') return `/admin/${financeKind}`;
    return (
      (
        {
          jobs: '/admin/jobs',
          users: '/admin/users',
          companies: '/admin/companies',
          reports: '/admin/reports',
          activity: '/admin/audit-logs',
          closures: '/admin/account-closures',
        } as Partial<Record<AdminSection, string>>
      )[section] ?? ''
    );
  }, [section, learningKind, financeKind]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      if (section === 'overview') {
        const overviewParams = new URLSearchParams();
        if (overviewFrom)
          overviewParams.set(
            'from',
            new Date(`${overviewFrom}T00:00:00`).toISOString(),
          );
        if (overviewTo)
          overviewParams.set(
            'to',
            new Date(`${overviewTo}T23:59:59.999`).toISOString(),
          );
        const overviewQuery = overviewParams.size
          ? `?${overviewParams.toString()}`
          : '';
        void clientApi<Overview>(`/admin/overview${overviewQuery}`)
          .then((value) => {
            if (!cancelled) setOverview(value);
          })
          .catch((cause: unknown) => {
            if (!cancelled)
              setError(cause instanceof Error ? cause.message : copy.loadError);
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
        return;
      }
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
      });
      if (query.trim()) params.set('q', query.trim());
      if (filter !== 'ALL') {
        const isCategory =
          section === 'jobs' && ['FREELANCE', 'EMPLOYMENT'].includes(filter);
        const isType =
          (section === 'reports' && ['JOB', 'USER'].includes(filter)) ||
          (section === 'users' && ['FREELANCER', 'CLIENT'].includes(filter)) ||
          section === 'activity';
        params.set(
          isCategory
            ? 'category'
            : section === 'companies'
              ? 'verificationStatus'
              : isType
                ? 'type'
                : 'status',
          filter,
        );
      }
      if (section === 'companies') params.set('type', companyType);
      if (fromDate)
        params.set('from', new Date(`${fromDate}T00:00:00`).toISOString());
      if (toDate)
        params.set('to', new Date(`${toDate}T23:59:59.999`).toISOString());
      void clientApi<PageData>(`${endpoint}?${params.toString()}`)
        .then((value) => {
          if (!cancelled) setPageData(value);
        })
        .catch((cause: unknown) => {
          if (!cancelled)
            setError(cause instanceof Error ? cause.message : copy.loadError);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    section,
    learningKind,
    financeKind,
    companyType,
    query,
    filter,
    fromDate,
    toDate,
    overviewFrom,
    overviewTo,
    page,
    endpoint,
    refresh,
    copy.loadError,
  ]);

  useEffect(() => {
    if (
      !pendingAction ||
      !(
        (pendingAction.path.includes('/learning-paths') &&
          pendingAction.body.status === undefined) ||
        (pendingAction.path.endsWith('/skills') &&
          section === 'learning' &&
          learningKind === 'occupations')
      )
    )
      return;
    let cancelled = false;
    void Promise.all([
      clientApi<PageData>(
        '/admin/catalog/skills?page=1&limit=100&status=ACTIVE',
      ),
      clientApi<PageData>(
        '/admin/catalog/resources?page=1&limit=100&status=ACTIVE',
      ),
      clientApi<PageData>(
        '/admin/catalog/occupations?page=1&limit=100&status=ACTIVE',
      ),
    ])
      .then(([skills, resources, occupations]) => {
        if (cancelled) return;
        setAvailableSkills(skills.items);
        setAvailableResources(resources.items);
        setAvailableOccupations(occupations.items);
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setError(cause instanceof Error ? cause.message : copy.loadError);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingAction, section, learningKind, refresh, copy.loadError]);

  useEffect(() => {
    if (!selected) return;
    const paths: Partial<Record<AdminSection, string>> = {
      jobs: `/admin/jobs/${selected.id}`,
      users: `/admin/users/${selected.id}`,
      companies: `/admin/companies/${selected.id}?type=${companyType}`,
      reports: `/admin/reports/${selected.id}`,
    };
    const path = paths[section];
    if (!path) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) setDetail(selected);
      });
      return () => {
        cancelled = true;
      };
    }
    let cancelled = false;
    void clientApi<AdminRow>(path)
      .then((value) => {
        if (!cancelled) setDetail(value);
      })
      .catch(() => {
        if (!cancelled) setDetail(selected);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, section, companyType]);

  function changeSection(next: AdminSection) {
    setSection(next);
    setPage(1);
    setFilter('ALL');
    setQuery('');
    setFromDate('');
    setToDate('');
    setPageData(null);
    setNotice('');
  }

  function openDetails(row: AdminRow) {
    setDetail(null);
    setSelected(row);
  }

  function openAction(action: PendingAction) {
    setReason('');
    setExtra('');
    setDraftName('');
    setDraftCode('');
    setDraftSlug('');
    setDraftViName('');
    setDraftEnName('');
    setDraftCategory('');
    setDraftDescription('');
    setDraftUrl('');
    setDraftProvider('');
    setDraftResourceType('COURSE');
    setDraftLanguage(locale === 'vi' ? 'vi' : 'en');
    setDraftIsFree(true);
    setDraftTargetOccupationId('');
    setDraftPathSteps([]);
    setSelectedSkillIds([]);
    setPendingAction(action);
  }

  async function runAction() {
    if (!pendingAction) return;
    const isCreateSkill = pendingAction.path === '/admin/catalog/skills';
    const isCreateAlias = pendingAction.path.endsWith('/aliases');
    const isCreateOccupation =
      pendingAction.path === '/admin/catalog/occupations';
    const isOccupationEdit =
      /^\/admin\/catalog\/occupations\/[^/]+$/.test(pendingAction.path) &&
      pendingAction.body.isActive === undefined;
    const isSkillEdit =
      /^\/admin\/catalog\/skills\/[^/]+$/.test(pendingAction.path) &&
      pendingAction.body.isActive === undefined;
    const isOccupationMap =
      pendingAction.path.endsWith('/skills') && learningKind === 'occupations';
    const isPathCreate = pendingAction.path === '/admin/catalog/learning-paths';
    const isPathEdit =
      /^\/admin\/catalog\/learning-paths\/[^/]+$/.test(pendingAction.path) &&
      pendingAction.body.status === undefined;
    const isResourceCreate = pendingAction.path === '/admin/catalog/resources';
    const isResourceEdit =
      /^\/admin\/catalog\/resources\/[^/]+$/.test(pendingAction.path) &&
      pendingAction.body.isActive === undefined;
    const isPathForm = isPathCreate || isPathEdit;
    const isResourceForm = isResourceCreate || isResourceEdit;
    const pathSteps = draftPathSteps.map((step, index) => ({
      ...(step.id ? { id: step.id } : {}),
      position: step.position || index + 1,
      skillId: step.skillId,
      ...(step.resourceId ? { resourceId: step.resourceId } : {}),
      title: step.title.trim(),
      objective: step.objective.trim(),
      ...(step.estimatedMinutes.trim()
        ? { estimatedMinutes: Number(step.estimatedMinutes) }
        : {}),
    }));
    if (
      reason.trim().length < 3 ||
      ((isCreateSkill || isCreateAlias) && draftName.trim().length < 2) ||
      (isSkillEdit && draftName.trim().length < 2) ||
      (isCreateOccupation &&
        (draftCode.trim().length < 2 ||
          draftSlug.trim().length < 2 ||
          draftViName.trim().length < 2 ||
          draftEnName.trim().length < 2)) ||
      (isPathForm &&
        (draftName.trim().length < 2 ||
          (isPathCreate && draftSlug.trim().length < 2) ||
          pathSteps.some((step) => step.title.length < 2 || !step.skillId))) ||
      (isResourceForm &&
        (draftName.trim().length < 2 ||
          draftProvider.trim().length < 2 ||
          !draftUrl.trim()))
    ) {
      setError(copy.requiredReason);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await clientApi(pendingAction.path, {
        method: pendingAction.method,
        body: JSON.stringify({
          ...pendingAction.body,
          ...(isCreateSkill || isSkillEdit ? { name: draftName.trim() } : {}),
          ...(isCreateAlias ? { alias: draftName.trim(), locale } : {}),
          ...(isCreateOccupation
            ? {
                code: draftCode.trim(),
                slug: draftSlug.trim(),
                category: draftCategory.trim() || undefined,
                labels: [
                  { locale: 'vi', name: draftViName.trim() },
                  { locale: 'en', name: draftEnName.trim() },
                ],
              }
            : {}),
          ...(isOccupationEdit
            ? {
                category: draftCategory.trim() || null,
                labels: [
                  { locale: 'vi', name: draftViName.trim() },
                  { locale: 'en', name: draftEnName.trim() },
                ],
              }
            : {}),
          ...(isOccupationMap
            ? {
                skills: selectedSkillIds.map((skillId) => ({
                  skillId,
                  targetLevel: 3,
                  importance: 1,
                  isRequired: true,
                })),
              }
            : {}),
          ...(isPathForm
            ? {
                ...(isPathCreate ? { slug: draftSlug.trim() } : {}),
                title: draftName.trim(),
                description: draftDescription.trim(),
                ...(isPathCreate && !draftTargetOccupationId
                  ? {}
                  : { targetOccupationId: draftTargetOccupationId || null }),
                ...(isPathCreate ? { status: 'DRAFT' } : {}),
                steps: pathSteps,
              }
            : {}),
          ...(isResourceForm
            ? {
                ...(isResourceCreate
                  ? {
                      provider: draftProvider.trim(),
                      resourceType: draftResourceType,
                      languageCode: draftLanguage.trim() || 'vi',
                      isFree: draftIsFree,
                    }
                  : {}),
                title: draftName.trim(),
                canonicalUrl: draftUrl.trim(),
                description: draftDescription.trim(),
                ...(!isResourceCreate
                  ? {
                      languageCode: draftLanguage.trim() || 'vi',
                      isFree: draftIsFree,
                    }
                  : {}),
              }
            : {}),
          reason: reason.trim(),
          ...(pendingAction.body.status === 'REVIEWED' ||
          pendingAction.body.status === 'DISMISSED'
            ? { adminNote: extra.trim() || reason.trim() }
            : {}),
        }),
      });
      setNotice(copy.actionDone);
      if (
        pendingAction.method === 'DELETE' &&
        pendingAction.path.includes('/aliases/')
      ) {
        setSelected(null);
        setDetail(null);
      }
      setPendingAction(null);
      pendingAction.onDone?.();
      if (section === 'overview') setOverview(null);
      else setPageData(null);
      setRefresh((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.actionError);
    } finally {
      setSaving(false);
    }
  }

  function requestRowAction(
    row: AdminRow,
    action: 'primary' | 'secondary' | 'alias' | 'edit' | 'map',
  ) {
    const id = row.id;
    const currentStatus = toText(
      row.status ?? row.accountStatus ?? row.verificationStatus ?? row.isActive,
    );
    if (section === 'jobs') {
      const status = action === 'primary' ? 'OPEN' : 'CANCELLED';
      openAction({
        title: status === 'OPEN' ? copy.approve : copy.remove,
        description: toText(row.title),
        path: `/admin/jobs/${id}/moderate`,
        method: 'POST',
        body: { status },
      });
    } else if (section === 'users') {
      const accountStatus = action === 'primary' ? 'SUSPENDED' : 'ACTIVE';
      openAction({
        title: accountStatus === 'SUSPENDED' ? copy.suspend : copy.reactivate,
        description: toText(row.email),
        path: `/admin/users/${id}/status`,
        method: 'PATCH',
        body: { accountStatus },
      });
    } else if (section === 'companies') {
      const verified = action === 'primary';
      openAction({
        title: verified ? copy.verify : copy.reject,
        description: toText(row.name ?? row.companyName),
        path: `/admin/companies/${id}/verify`,
        method: 'POST',
        body: { verified, entityType: companyType },
      });
    } else if (section === 'reports') {
      const status = action === 'primary' ? 'REVIEWED' : 'DISMISSED';
      openAction({
        title: status === 'REVIEWED' ? copy.review : copy.dismiss,
        description: toText(row.reason),
        path: `/admin/reports/${id}`,
        method: 'PATCH',
        body: { status },
      });
    } else if (section === 'learning') {
      const status = currentStatus === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
      if (learningKind === 'skills' && action === 'alias') {
        openAction({
          title: copy.addAlias,
          description: toText(row.name),
          path: `/admin/catalog/skills/${id}/aliases`,
          method: 'POST',
          body: {},
        });
        return;
      }
      if (action === 'map' && learningKind === 'occupations') {
        openAction({
          title: locale === 'vi' ? 'Liên kết kỹ năng' : 'Map skills',
          description: toText(row.code),
          path: `/admin/catalog/occupations/${id}/skills`,
          method: 'PUT',
          body: {},
        });
        const currentSkills = Array.isArray(row.skills)
          ? row.skills
              .map((entry) => nested(nested(entry).skill).id)
              .filter((value): value is string => typeof value === 'string')
          : [];
        setSelectedSkillIds(currentSkills);
        return;
      }
      if (action === 'edit' && learningKind === 'skills') {
        openAction({
          title: locale === 'vi' ? 'Đổi tên kỹ năng' : 'Rename skill',
          description: toText(row.name),
          path: `/admin/catalog/skills/${id}`,
          method: 'PATCH',
          body: {},
        });
        setDraftName(toText(row.name));
        return;
      }
      if (action === 'edit' && learningKind === 'occupations') {
        const labels = Array.isArray(row.labels) ? row.labels.map(nested) : [];
        openAction({
          title: locale === 'vi' ? 'Sửa nghề nghiệp' : 'Edit occupation',
          description: toText(row.code),
          path: `/admin/catalog/occupations/${id}`,
          method: 'PATCH',
          body: {},
        });
        setDraftCategory(toText(row.category));
        setDraftViName(
          toText(labels.find((label) => label.locale === 'vi')?.name),
        );
        setDraftEnName(
          toText(labels.find((label) => label.locale === 'en')?.name),
        );
        return;
      }
      if (action === 'edit' && learningKind === 'paths') {
        const steps = Array.isArray(row.steps)
          ? row.steps.map((value, index) => {
              const step = nested(value);
              return {
                id: toText(step.id) || undefined,
                position:
                  typeof step.position === 'number' ? step.position : index + 1,
                skillId: toText(step.skillId),
                resourceId: toText(step.resourceId),
                title: toText(step.title),
                objective: toText(step.objective),
                estimatedMinutes: step.estimatedMinutes
                  ? String(step.estimatedMinutes)
                  : '',
              };
            })
          : [];
        openAction({
          title: locale === 'vi' ? 'Sửa lộ trình học' : 'Edit learning path',
          description: toText(row.slug),
          path: `/admin/catalog/learning-paths/${id}`,
          method: 'PATCH',
          body: {},
        });
        setDraftName(toText(row.title));
        setDraftDescription(toText(row.description));
        setDraftTargetOccupationId(toText(row.targetOccupationId));
        setDraftPathSteps(steps);
        return;
      }
      if (action === 'edit' && learningKind === 'resources') {
        openAction({
          title: locale === 'vi' ? 'Sửa tài nguyên' : 'Edit resource',
          description: toText(row.provider),
          path: `/admin/catalog/resources/${id}`,
          method: 'PATCH',
          body: {},
        });
        setDraftName(toText(row.title));
        setDraftProvider(toText(row.provider));
        setDraftUrl(toText(row.canonicalUrl));
        setDraftLanguage(toText(row.languageCode) || 'vi');
        setDraftDescription(toText(row.description));
        setDraftIsFree(row.isFree !== false);
        return;
      }
      if (
        learningKind === 'skills' ||
        learningKind === 'occupations' ||
        learningKind === 'resources'
      ) {
        const isActive = row.isActive !== true;
        const path = `/admin/catalog/${learningKind === 'skills' ? 'skills' : learningKind === 'occupations' ? 'occupations' : 'resources'}/${id}`;
        openAction({
          title: isActive ? copy.activate : copy.deactivate,
          description: toText(row.name ?? row.title ?? row.code),
          path,
          method: 'PATCH',
          body: { isActive },
        });
      } else {
        openAction({
          title: status === 'PUBLISHED' ? copy.publish : copy.archive,
          description: toText(row.title),
          path: `/admin/catalog/learning-paths/${id}`,
          method: 'PATCH',
          body: { status },
        });
      }
    }
  }

  function openCreate() {
    if (learningKind === 'skills') {
      openAction({
        title: copy.createSkill,
        description: '',
        path: '/admin/catalog/skills',
        method: 'POST',
        body: {},
      });
    } else if (learningKind === 'occupations') {
      openAction({
        title: copy.createOccupation,
        description: '',
        path: '/admin/catalog/occupations',
        method: 'POST',
        body: {},
      });
    } else if (learningKind === 'paths') {
      openAction({
        title: locale === 'vi' ? 'Tạo lộ trình học' : 'Create learning path',
        description: '',
        path: '/admin/catalog/learning-paths',
        method: 'POST',
        body: {},
      });
    } else if (learningKind === 'resources') {
      openAction({
        title:
          locale === 'vi' ? 'Thêm tài nguyên học tập' : 'Add learning resource',
        description: '',
        path: '/admin/catalog/resources',
        method: 'POST',
        body: {},
      });
    }
  }

  function getRowAction(row: AdminRow) {
    const status = toText(
      row.status ?? row.accountStatus ?? row.verificationStatus ?? row.isActive,
    );
    if (section === 'jobs') {
      const contractCount = Number(nested(row._count).contracts ?? 0);
      const canOpen =
        ['DRAFT', 'PAUSED', 'EXPIRED', 'CANCELLED'].includes(status) &&
        !(status === 'CANCELLED' && contractCount > 0);
      const canRemove = ['DRAFT', 'OPEN', 'PAUSED', 'EXPIRED'].includes(status);
      return [
        ...(canOpen ? [{ label: copy.approve, primary: true }] : []),
        ...(canRemove ? [{ label: copy.remove, primary: false }] : []),
      ];
    }
    if (section === 'users')
      return row.isAdmin === true
        ? []
        : [
            ...(status === 'ACTIVE'
              ? [{ label: copy.suspend, primary: true }]
              : []),
            ...(status === 'SUSPENDED'
              ? [{ label: copy.reactivate, primary: false }]
              : []),
          ];
    if (section === 'companies')
      return status === 'PENDING' || status === 'UNVERIFIED'
        ? [
            { label: copy.verify, primary: true },
            { label: copy.reject, primary: false },
          ]
        : [];
    if (section === 'reports')
      return status === 'PENDING'
        ? [
            { label: copy.review, primary: true },
            { label: copy.dismiss, primary: false },
          ]
        : [];
    if (section === 'learning') {
      if (learningKind === 'skills')
        return [
          {
            label: row.isActive === true ? copy.deactivate : copy.activate,
            primary: row.isActive !== true,
          },
          { label: copy.addAlias, primary: false, alias: true },
          {
            label: locale === 'vi' ? 'Đổi tên' : 'Rename',
            primary: false,
            edit: true,
          },
        ];
      if (learningKind === 'occupations')
        return [
          {
            label: row.isActive === true ? copy.deactivate : copy.activate,
            primary: row.isActive !== true,
          },
          {
            label: locale === 'vi' ? 'Sửa' : 'Edit',
            primary: false,
            edit: true,
          },
          {
            label: locale === 'vi' ? 'Liên kết kỹ năng' : 'Map skills',
            primary: false,
            map: true,
          },
        ];
      if (learningKind === 'resources')
        return [
          {
            label: row.isActive === true ? copy.deactivate : copy.activate,
            primary: row.isActive !== true,
          },
          {
            label: locale === 'vi' ? 'Sửa' : 'Edit',
            primary: false,
            edit: true,
          },
        ];
      return [
        {
          label: status === 'PUBLISHED' ? copy.archive : copy.publish,
          primary: status !== 'PUBLISHED',
        },
        {
          label: locale === 'vi' ? 'Sửa nội dung' : 'Edit content',
          primary: false,
          edit: true,
        },
      ];
    }
    return [];
  }

  function openReportedTarget() {
    if (!detail || section !== 'reports' || !detail.target) return;
    const targetType = toText(detail.targetType);
    const targetId = toText(detail.targetId);
    if (!targetId || !['JOB', 'USER'].includes(targetType)) return;
    changeSection(targetType === 'JOB' ? 'jobs' : 'users');
    setDetail(null);
    setSelected({ id: targetId });
  }

  const sections: AdminSection[] = [
    'overview',
    'jobs',
    'users',
    'companies',
    'reports',
    'learning',
    'finance',
    'activity',
    'closures',
  ];
  const sectionName: Record<AdminSection, string> = {
    overview: copy.overview,
    jobs: copy.jobs,
    users: copy.users,
    companies: copy.companies,
    reports: copy.reports,
    learning: copy.learning,
    finance: copy.finance,
    activity: copy.activity,
    closures: copy.closures,
  };
  const titleFor = (row: AdminRow) => {
    const firstLabel = Array.isArray(row.labels)
      ? nested(row.labels[0]).name
      : undefined;
    const wallet = nested(row.wallet);
    const account = nested(wallet.user ?? row.user);
    return toText(
      row.title ??
        row.displayName ??
        row.companyName ??
        row.name ??
        firstLabel ??
        row.action ??
        account.displayName ??
        row.provider ??
        row.id,
    );
  };
  const statusFor = (row: AdminRow) =>
    toText(
      row.status ??
        row.accountStatus ??
        row.verificationStatus ??
        (row.isActive === true
          ? 'ACTIVE'
          : row.isActive === false
            ? 'INACTIVE'
            : ''),
    );
  const subtitleFor = (row: AdminRow) => {
    const company = nested(row.client);
    const target = nested(row.target);
    const reporter = nested(row.reporter);
    const contact = nested(row.contact);
    return toText(
      row.email ??
        row.reason ??
        company.companyName ??
        row.provider ??
        target.title ??
        target.displayName ??
        contact.email ??
        reporter.email ??
        row.code ??
        row.slug,
    );
  };

  return (
    <section className="min-w-0 space-y-5" aria-label={copy.title}>
      {(section === 'learning' || section === 'finance') && (
        <div className="flex justify-end">
        <div className="flex flex-wrap items-center gap-2">
          {section === 'learning' && (
            <Select
              value={learningKind}
              onValueChange={(value) => {
                setLearningKind(value as typeof learningKind);
                setPage(1);
                setPageData(null);
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="skills">{copy.skills}</SelectItem>
                <SelectItem value="occupations">{copy.occupations}</SelectItem>
                <SelectItem value="paths">{copy.paths}</SelectItem>
                <SelectItem value="resources">{copy.resources}</SelectItem>
              </SelectContent>
            </Select>
          )}
          {section === 'finance' && (
            <Select
              value={financeKind}
              onValueChange={(value) => {
                setFinanceKind(value as typeof financeKind);
                setPage(1);
                setPageData(null);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="payments">{copy.payments}</SelectItem>
                <SelectItem value="ledger">{copy.ledger}</SelectItem>
              </SelectContent>
            </Select>
          )}
          {section === 'learning' && (
            <Button onClick={openCreate}>{copy.create}</Button>
          )}
        </div>
        </div>
      )}
      <nav
        aria-label={copy.title}
        className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
      >
        {sections.map((item) => {
          const Icon = sectionIcons[item];
          return (
            <Button
              key={item}
              variant={section === item ? 'default' : 'ghost'}
              size="sm"
              className="shrink-0"
              onClick={() => changeSection(item)}
            >
              <Icon className="mr-1.5 size-4" />
              {sectionName[item]}
            </Button>
          );
        })}
      </nav>
      {error && (
        <div className="flex justify-end">
          <ToastFeedback message={error} type="error" />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setError('');
              if (section === 'overview') setOverview(null);
              else setPageData(null);
            }}
          >
            {copy.retry}
          </Button>
        </div>
      )}
      {notice && <ToastFeedback message={notice} type="success" />}
      {section !== 'overview' && (
        <div className="flex justify-end">
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            {section === 'companies' && (
              <Select
                value={companyType}
                onValueChange={(value) => {
                  setCompanyType(value as typeof companyType);
                  setPage(1);
                  setPageData(null);
                }}
              >
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLIENT_PROFILE">
                    {copy.profileType}
                  </SelectItem>
                  <SelectItem value="ORGANIZATION">
                    {copy.organizationType}
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
            {section !== 'closures' && (
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label={copy.search}
                  className="pl-9"
                  placeholder={copy.search}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                    setPageData(null);
                  }}
                />
              </div>
            )}
            {['jobs', 'reports', 'activity'].includes(section) && (
              <>
                <Input
                  aria-label={locale === 'vi' ? 'Từ ngày' : 'From date'}
                  type="date"
                  className="w-full sm:w-40"
                  value={fromDate}
                  onChange={(event) => {
                    setFromDate(event.target.value);
                    setPage(1);
                    setPageData(null);
                  }}
                />
                <Input
                  aria-label={locale === 'vi' ? 'Đến ngày' : 'To date'}
                  type="date"
                  className="w-full sm:w-40"
                  value={toDate}
                  onChange={(event) => {
                    setToDate(event.target.value);
                    setPage(1);
                    setPageData(null);
                  }}
                />
              </>
            )}
            <FilterSelect
              section={section}
              kind={section === 'finance' ? financeKind : learningKind}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setPage(1);
                setPageData(null);
              }}
              copy={copy}
            />
          </div>
        </div>
      )}
      {loading && pageData && (
        <div
          className="flex items-center gap-2 text-xs text-muted-foreground"
          role="status"
        >
          <LoaderCircle className="size-3.5 animate-spin" />
          {copy.loading}
        </div>
      )}
      {section === 'overview' ? (
        <AdminOverviewPanel overview={overview} locale={locale} copy={copy} overviewFrom={overviewFrom} overviewTo={overviewTo} onOverviewFromChange={setOverviewFrom} onOverviewToChange={setOverviewTo} onNavigate={changeSection} />
      ) : (
        <>
          {section === 'finance' && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{copy.sandbox}</Badge>
              <Badge variant="outline">{copy.readOnly}</Badge>
            </div>
          )}
          <AdminRecordTable pageData={pageData} loading={loading} page={page} locale={locale} copy={copy} getRowAction={getRowAction} statusFor={statusFor} titleFor={titleFor} subtitleFor={subtitleFor} onOpenDetails={openDetails} onRowAction={requestRowAction} onPageChange={setPage} />
        </>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setDetail(null);
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {detail ? titleFor(detail) : copy.loading}
            </DialogTitle>
            <DialogDescription>{copy.details}</DialogDescription>
          </DialogHeader>
          {detail ? (
            <DetailContent
              row={detail}
              section={section}
              kind={learningKind}
              locale={locale}
              copy={copy}
              onRemoveAlias={(aliasId, alias) =>
                openAction({
                  title: locale === 'vi' ? 'Gỡ tên gọi khác' : 'Remove alias',
                  description: alias,
                  path: `/admin/catalog/skills/${detail.id}/aliases/${aliasId}`,
                  method: 'DELETE',
                  body: {},
                })
              }
            />
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
          <DialogFooter>
            {section === 'reports' && Boolean(detail?.target) && (
              <Button variant="outline" onClick={openReportedTarget}>
                {locale === 'vi'
                  ? 'Mở đối tượng được báo cáo'
                  : 'Open reported target'}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                setSelected(null);
                setDetail(null);
              }}
            >
              {copy.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open && !saving) setPendingAction(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.title ?? copy.confirmAction}
            </DialogTitle>
            <DialogDescription>
              {pendingAction?.description || copy.reasonHint}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {pendingAction !== null &&
              (pendingAction.path === '/admin/catalog/skills' ||
                pendingAction.path.endsWith('/aliases') ||
                (/^\/admin\/catalog\/skills\/[^/]+$/.test(pendingAction.path) &&
                  pendingAction.body.isActive === undefined)) && (
                <div className="grid gap-2">
                  <Label htmlFor="admin-skill-name">
                    {pendingAction.path.endsWith('/aliases')
                      ? copy.addAlias
                      : copy.skillName}
                  </Label>
                  <Input
                    id="admin-skill-name"
                    autoFocus
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                  />
                </div>
              )}
            {pendingAction !== null &&
              (pendingAction.path === '/admin/catalog/occupations' ||
                (/^\/admin\/catalog\/occupations\/[^/]+$/.test(
                  pendingAction.path,
                ) &&
                  pendingAction.body.isActive === undefined)) && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="admin-occ-code">{copy.code}</Label>
                    <Input
                      id="admin-occ-code"
                      autoFocus={
                        pendingAction.path === '/admin/catalog/occupations'
                      }
                      value={draftCode}
                      onChange={(event) => setDraftCode(event.target.value)}
                      disabled={
                        pendingAction.path !== '/admin/catalog/occupations'
                      }
                    />
                  </div>
                  {pendingAction.path === '/admin/catalog/occupations' && (
                    <div className="grid gap-2">
                      <Label htmlFor="admin-occ-slug">{copy.slug}</Label>
                      <Input
                        id="admin-occ-slug"
                        value={draftSlug}
                        onChange={(event) => setDraftSlug(event.target.value)}
                      />
                    </div>
                  )}
                  <div className="grid gap-2">
                    <Label htmlFor="admin-occ-category">
                      {locale === 'vi' ? 'Nhóm nghề' : 'Category'}
                    </Label>
                    <Input
                      id="admin-occ-category"
                      value={draftCategory}
                      onChange={(event) => setDraftCategory(event.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-occ-vi">{copy.vietnameseName}</Label>
                    <Input
                      id="admin-occ-vi"
                      value={draftViName}
                      onChange={(event) => setDraftViName(event.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-occ-en">{copy.englishName}</Label>
                    <Input
                      id="admin-occ-en"
                      value={draftEnName}
                      onChange={(event) => setDraftEnName(event.target.value)}
                    />
                  </div>
                </div>
              )}
            {pendingAction?.path.endsWith('/skills') &&
              section === 'learning' &&
              learningKind === 'occupations' && (
                <div className="grid gap-2">
                  <Label>
                    {locale === 'vi'
                      ? 'Chọn kỹ năng cần liên kết'
                      : 'Select skills to map'}
                  </Label>
                  <div className="max-h-60 space-y-2 overflow-y-auto rounded-md border p-3">
                    {availableSkills.map((skill) => (
                      <label
                        key={skill.id}
                        className="flex cursor-pointer items-center gap-3 rounded-sm p-1 text-sm"
                      >
                        <Checkbox
                          checked={selectedSkillIds.includes(skill.id)}
                          onCheckedChange={(checked) =>
                            setSelectedSkillIds((current) =>
                              checked === true
                                ? [...new Set([...current, skill.id])]
                                : current.filter((id) => id !== skill.id),
                            )
                          }
                        />
                        <span>{toText(skill.name)}</span>
                      </label>
                    ))}
                    {availableSkills.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {copy.noData}
                      </p>
                    )}
                  </div>
                </div>
              )}
            {pendingAction !== null &&
              (pendingAction.path === '/admin/catalog/learning-paths' ||
                (/^\/admin\/catalog\/learning-paths\/[^/]+$/.test(
                  pendingAction.path,
                ) &&
                  pendingAction.body.status === undefined)) && (
                <div className="grid gap-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {pendingAction.path === '/admin/catalog/learning-paths' && (
                      <div className="grid gap-2">
                        <Label htmlFor="admin-path-slug">{copy.slug}</Label>
                        <Input
                          id="admin-path-slug"
                          value={draftSlug}
                          onChange={(event) => setDraftSlug(event.target.value)}
                        />
                      </div>
                    )}
                    <div className="grid gap-2">
                      <Label htmlFor="admin-path-title">
                        {copy.titleLabel}
                      </Label>
                      <Input
                        id="admin-path-title"
                        autoFocus
                        value={draftName}
                        onChange={(event) => setDraftName(event.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-path-description">
                      {copy.details}
                    </Label>
                    <Textarea
                      id="admin-path-description"
                      value={draftDescription}
                      onChange={(event) =>
                        setDraftDescription(event.target.value)
                      }
                      maxLength={5000}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-path-occupation">
                      {locale === 'vi'
                        ? 'Nghề nghiệp mục tiêu'
                        : 'Target occupation'}
                    </Label>
                    <Select
                      value={draftTargetOccupationId || 'none'}
                      onValueChange={(value) =>
                        setDraftTargetOccupationId(
                          value === 'none' ? '' : value,
                        )
                      }
                    >
                      <SelectTrigger id="admin-path-occupation">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          {locale === 'vi'
                            ? 'Chưa chọn nghề nghiệp'
                            : 'No target occupation'}
                        </SelectItem>
                        {availableOccupations.map((occupation) => (
                          <SelectItem key={occupation.id} value={occupation.id}>
                            {`${toText(occupation.code)} · ${toText(nested(Array.isArray(occupation.labels) ? occupation.labels.find((item) => nested(item).locale === locale) : null).name) || toText(occupation.slug)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <Label>
                        {locale === 'vi'
                          ? 'Nội dung lộ trình'
                          : 'Learning steps'}
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!availableSkills.length}
                        onClick={() =>
                          setDraftPathSteps((items) => [
                            ...items,
                            {
                              position: items.length + 1,
                              skillId: toText(availableSkills[0]?.id),
                              resourceId: '',
                              title: '',
                              objective: '',
                              estimatedMinutes: '',
                            },
                          ])
                        }
                      >
                        {locale === 'vi' ? 'Thêm bài học' : 'Add step'}
                      </Button>
                    </div>
                    {draftPathSteps.map((step, index) => (
                      <div
                        key={step.id ?? `step-${index}`}
                        className="grid gap-2 rounded-md border p-3"
                      >
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="grid gap-2">
                            <Label htmlFor={`path-skill-${index}`}>
                              {copy.skills}
                            </Label>
                            <Select
                              value={step.skillId || undefined}
                              onValueChange={(skillId) =>
                                setDraftPathSteps((items) =>
                                  items.map((item, position) =>
                                    position === index
                                      ? { ...item, skillId }
                                      : item,
                                  ),
                                )
                              }
                            >
                              <SelectTrigger id={`path-skill-${index}`}>
                                <SelectValue placeholder={copy.skills} />
                              </SelectTrigger>
                              <SelectContent>
                                {availableSkills.map((skill) => (
                                  <SelectItem key={skill.id} value={skill.id}>
                                    {toText(skill.name)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor={`path-resource-${index}`}>
                              {copy.resources}
                            </Label>
                            <Select
                              value={step.resourceId || 'none'}
                              onValueChange={(resourceId) =>
                                setDraftPathSteps((items) =>
                                  items.map((item, position) =>
                                    position === index
                                      ? {
                                          ...item,
                                          resourceId:
                                            resourceId === 'none'
                                              ? ''
                                              : resourceId,
                                        }
                                      : item,
                                  ),
                                )
                              }
                            >
                              <SelectTrigger id={`path-resource-${index}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">
                                  {locale === 'vi'
                                    ? 'Không gắn tài nguyên'
                                    : 'No resource'}
                                </SelectItem>
                                {availableResources.map((resource) => (
                                  <SelectItem
                                    key={resource.id}
                                    value={resource.id}
                                  >
                                    {toText(resource.title)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="grid gap-2">
                            <Label htmlFor={`path-step-title-${index}`}>
                              {copy.titleLabel}
                            </Label>
                            <Input
                              id={`path-step-title-${index}`}
                              value={step.title}
                              onChange={(event) =>
                                setDraftPathSteps((items) =>
                                  items.map((item, position) =>
                                    position === index
                                      ? { ...item, title: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor={`path-step-minutes-${index}`}>
                              {locale === 'vi'
                                ? 'Thời lượng (phút)'
                                : 'Duration (minutes)'}
                            </Label>
                            <Input
                              id={`path-step-minutes-${index}`}
                              type="number"
                              min="1"
                              max="10000"
                              value={step.estimatedMinutes}
                              onChange={(event) =>
                                setDraftPathSteps((items) =>
                                  items.map((item, position) =>
                                    position === index
                                      ? {
                                          ...item,
                                          estimatedMinutes: event.target.value,
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </div>
                        </div>
                        <Textarea
                          aria-label={
                            locale === 'vi'
                              ? 'Mục tiêu bài học'
                              : 'Step objective'
                          }
                          placeholder={
                            locale === 'vi'
                              ? 'Mục tiêu bài học'
                              : 'Step objective'
                          }
                          value={step.objective}
                          onChange={(event) =>
                            setDraftPathSteps((items) =>
                              items.map((item, position) =>
                                position === index
                                  ? { ...item, objective: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            {pendingAction !== null &&
              (pendingAction.path === '/admin/catalog/resources' ||
                (/^\/admin\/catalog\/resources\/[^/]+$/.test(
                  pendingAction.path,
                ) &&
                  pendingAction.body.isActive === undefined)) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="admin-resource-title">
                      {copy.titleLabel}
                    </Label>
                    <Input
                      id="admin-resource-title"
                      autoFocus
                      value={draftName}
                      onChange={(event) => setDraftName(event.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-resource-provider">
                      {locale === 'vi' ? 'Nhà cung cấp' : 'Provider'}
                    </Label>
                    <Input
                      id="admin-resource-provider"
                      value={draftProvider}
                      onChange={(event) => setDraftProvider(event.target.value)}
                    />
                  </div>
                  {pendingAction.path === '/admin/catalog/resources' && (
                    <div className="grid gap-2">
                      <Label htmlFor="admin-resource-type">{copy.type}</Label>
                      <Select
                        value={draftResourceType}
                        onValueChange={setDraftResourceType}
                      >
                        <SelectTrigger id="admin-resource-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            'COURSE',
                            'ARTICLE',
                            'VIDEO',
                            'BOOK',
                            'EXERCISE',
                            'PROJECT',
                            'OTHER',
                          ].map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="grid gap-2">
                    <Label htmlFor="admin-resource-language">
                      {locale === 'vi' ? 'Ngôn ngữ' : 'Language'}
                    </Label>
                    <Input
                      id="admin-resource-language"
                      maxLength={10}
                      value={draftLanguage}
                      onChange={(event) => setDraftLanguage(event.target.value)}
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="admin-resource-url">URL</Label>
                    <Input
                      id="admin-resource-url"
                      type="url"
                      value={draftUrl}
                      onChange={(event) => setDraftUrl(event.target.value)}
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="admin-resource-description">
                      {copy.details}
                    </Label>
                    <Textarea
                      id="admin-resource-description"
                      maxLength={3000}
                      value={draftDescription}
                      onChange={(event) =>
                        setDraftDescription(event.target.value)
                      }
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <Checkbox
                      checked={draftIsFree}
                      onCheckedChange={(checked) =>
                        setDraftIsFree(checked === true)
                      }
                    />
                    {locale === 'vi' ? 'Tài nguyên miễn phí' : 'Free resource'}
                  </label>
                </div>
              )}
            {pendingAction?.body.status === 'REVIEWED' ||
            pendingAction?.body.status === 'DISMISSED' ? (
              <div className="grid gap-2">
                <Label htmlFor="admin-note">{copy.note}</Label>
                <Textarea
                  id="admin-note"
                  value={extra}
                  onChange={(event) => setExtra(event.target.value)}
                  maxLength={3000}
                />
              </div>
            ) : null}
            <div className="grid gap-2">
              <Label htmlFor="admin-reason-note">{copy.reason}</Label>
              <Textarea
                id="admin-reason-note"
                autoFocus={
                  pendingAction?.path !== '/admin/catalog/skills' &&
                  !pendingAction?.path.endsWith('/aliases') &&
                  pendingAction?.path !== '/admin/catalog/occupations'
                }
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                placeholder={copy.reasonHint}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => setPendingAction(null)}
            >
              {copy.cancel}
            </Button>
            <Button disabled={saving} onClick={() => void runAction()}>
              {saving && <LoaderCircle className="mr-2 size-4 animate-spin" />}
              {copy.confirmAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>    </section>
  );
}
