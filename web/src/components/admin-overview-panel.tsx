'use client';

import { BadgeCheck, BriefcaseBusiness, Building2, CircleDollarSign, FileClock, Flag, ShieldAlert, UserRound, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { AdminCopy, AdminRow, AdminSection, Overview } from './admin-console';

const toText = (value: unknown) => (typeof value === 'string' ? value : '');
const nested = (value: unknown) => value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
function displayDate(value: unknown, locale: string) {
  if (typeof value !== 'string' && !(value instanceof Date)) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
export function AdminOverviewPanel({
  overview,
  locale,
  copy,
  overviewFrom,
  overviewTo,
  onOverviewFromChange,
  onOverviewToChange,
  onNavigate,
}: {
  overview: Overview | null;
  locale: string;
  copy: AdminCopy;
  overviewFrom: string;
  overviewTo: string;
  onOverviewFromChange: (value: string) => void;
  onOverviewToChange: (value: string) => void;
  onNavigate: (section: AdminSection) => void;
}) {
    if (!overview) return <LoadingCards />;
    const totals = overview.totals;
    const queues = overview.queues;
    const metrics = [
      { key: 'totalUsers', value: totals.users, icon: Users },
      { key: 'activeUsers', value: totals.activeUsers, icon: UserRound },
      { key: 'openJobs', value: totals.openJobs, icon: BriefcaseBusiness },
      { key: 'draftJobs', value: totals.draftJobs, icon: FileClock },
      { key: 'pausedJobs', value: totals.pausedJobs, icon: ShieldAlert },
      { key: 'applications', value: totals.applications, icon: BadgeCheck },
      {
        key: 'contracts',
        value: totals.activeContracts,
        icon: CircleDollarSign,
      },
    ] as const;
    const maxTrend = Math.max(
      1,
      ...overview.trends.flatMap((item) => [
        item.users,
        item.jobs,
        item.applications,
      ]),
    );
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <label className="grid gap-1 text-xs text-muted-foreground">
            <span>{locale === 'vi' ? 'Từ ngày' : 'From date'}</span>
            <Input
              type="date"
              className="w-full sm:w-40"
              value={overviewFrom}
              onChange={(event) => onOverviewFromChange(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            <span>{locale === 'vi' ? 'Đến ngày' : 'To date'}</span>
            <Input
              type="date"
              className="w-full sm:w-40"
              value={overviewTo}
              onChange={(event) => onOverviewToChange(event.target.value)}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({ key, value, icon: Icon }) => (
            <Card className="shadow-none" key={key}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{copy[key]}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">
                    {(value ?? 0).toLocaleString(
                      locale === 'vi' ? 'vi-VN' : 'en-US',
                    )}
                  </p>
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,.8fr)]">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">{copy.activityTrend}</CardTitle>
              <CardDescription>
                {locale === 'vi'
                  ? 'Số người dùng, tin tuyển dụng và hồ sơ mới theo ngày.'
                  : 'New users, job posts, and applications by day.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className="flex h-48 items-end gap-1.5 overflow-x-auto pb-1"
                role="img"
                aria-label={copy.activityTrend}
              >
                {overview.trends.map((day) => (
                  <div
                    className="flex h-full min-w-6 flex-1 flex-col justify-end gap-1"
                    key={day.date}
                    title={`${day.date}: ${day.users} users, ${day.jobs} jobs, ${day.applications} applications`}
                  >
                    <div className="flex h-full items-end justify-center gap-0.5">
                      <span
                        className={`w-1/4 rounded-t-sm bg-primary/80 ${chartHeight(day.users, maxTrend)}`}
                      />
                      <span
                        className={`w-1/4 rounded-t-sm bg-secondary ${chartHeight(day.jobs, maxTrend)}`}
                      />
                      <span
                        className={`w-1/4 rounded-t-sm bg-accent ${chartHeight(day.applications, maxTrend)}`}
                      />
                    </div>
                    <span className="truncate text-center text-[10px] text-muted-foreground">
                      {day.date.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                <Legend color="bg-primary/80" label={copy.users} />
                <Legend color="bg-secondary" label={copy.jobs} />
                <Legend color="bg-accent" label={copy.applications} />
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">{copy.queues}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(
                [
                  {
                    key: 'pendingReports',
                    target: 'reports',
                    value: queues.pendingReports,
                  },
                  {
                    key: 'pendingCompanies',
                    target: 'companies',
                    value:
                      queues.pendingClientVerifications +
                      queues.pendingOrganizationVerifications,
                  },
                  {
                    key: 'closureQueue',
                    target: 'closures',
                    value: queues.accountClosures,
                  },
                ] as const
              ).map(({ key, target, value }) => {
                const Icon =
                  target === 'reports'
                    ? Flag
                    : target === 'companies'
                      ? Building2
                      : FileClock;
                return (
                  <button
                    className="flex w-full items-center gap-3 rounded-md border p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    key={key}
                    onClick={() => onNavigate(target)}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 text-sm">{copy[key]}</span>
                    <Badge variant={value ? 'secondary' : 'outline'}>
                      {value}
                    </Badge>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base">{copy.recentActivity}</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityList
              items={overview.recentActivity}
              locale={locale}
              empty={copy.noData}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

function ActivityList({
  items,
  locale,
  empty,
}: {
  items: AdminRow[];
  locale: string;
  empty: string;
}) {
  if (!items.length)
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="divide-y">
      {items.map((item) => {
        const actor = nested(item.actor);
        const metadata = nested(item.metadata);
        return (
          <div
            className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
            key={item.id}
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {toText(item.action)}{' '}
                <span className="font-normal text-muted-foreground">
                  · {toText(item.entityType)}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {toText(actor.displayName) || 'System'} ·{' '}
                {toText(metadata.reason)}
              </p>
            </div>
            <time className="shrink-0 text-xs text-muted-foreground">
              {displayDate(item.createdAt, locale)}
            </time>
          </div>
        );
      })}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2 rounded-sm ${color}`} />
      {label}
    </span>
  );
}

function chartHeight(value: number, max: number) {
  const classes = [
    'h-0',
    'h-[8%]',
    'h-[16%]',
    'h-[24%]',
    'h-[32%]',
    'h-[40%]',
    'h-[48%]',
    'h-[56%]',
    'h-[64%]',
    'h-[72%]',
    'h-[80%]',
    'h-[88%]',
    'h-full',
  ];
  if (value <= 0) return classes[0];
  const bucket = Math.max(1, Math.min(12, Math.ceil((value / max) * 12)));
  return classes[bucket];
}

function LoadingCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 7 }, (_, index) => (
        <Skeleton key={index} className="h-24" />
      ))}
    </div>
  );
}
