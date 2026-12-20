'use client';

import { Button } from '@/components/ui/button';
import { statusLabel } from '@/lib/status-labels';
import type { AdminCopy, AdminRow, AdminSection } from './admin-console';

const toText = (value: unknown) => (typeof value === 'string' ? value : '');
const nested = (value: unknown) =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

function displayDate(value: unknown, locale: string) {
  if (typeof value !== 'string' && !(value instanceof Date)) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date);
}
export function DetailContent({
  row,
  section,
  kind,
  locale,
  copy,
  onRemoveAlias,
}: {
  row: AdminRow;
  section: AdminSection;
  kind: string;
  locale: string;
  copy: AdminCopy;
  onRemoveAlias: (aliasId: string, alias: string) => void;
}) {
  const fields: [string, unknown][] = [];
  if (section === 'jobs') {
    const client = nested(row.client);
    const user = nested(client.user);
    const counts = nested(row._count);
    fields.push(
      [copy.employer, client.companyName],
      [copy.email, user.email],
      [copy.statusLabel, row.status],
      [copy.category, row.category],
      [copy.created, row.createdAt],
      [
        locale === 'vi' ? 'Hồ sơ ứng tuyển' : 'Applications',
        counts.applications,
      ],
      [locale === 'vi' ? 'Đề xuất freelance' : 'Proposals', counts.proposals],
      [locale === 'vi' ? 'Hợp đồng' : 'Contracts', counts.contracts],
      [copy.details, row.description],
    );
  } else if (section === 'users') {
    const client = nested(row.client);
    const freelancer = nested(row.freelancer);
    const counts = nested(row._count);
    const skills = Array.isArray(freelancer.skills)
      ? freelancer.skills.map((entry) =>
          toText(nested(nested(entry).skill).name),
        )
      : [];
    fields.push(
      [copy.name, row.displayName],
      [copy.email, row.email],
      [copy.accountStatus, row.accountStatus],
      [copy.status, row.activeMode],
      [copy.created, row.createdAt],
      [copy.employer, client.companyName],
      [copy.titleLabel, freelancer.headline],
      [locale === 'vi' ? 'Địa điểm' : 'Location', freelancer.location],
      [copy.skills, skills.join(', ')],
      [copy.applications, counts.applications],
      [copy.jobs, counts.jobsCreated],
    );
  } else if (section === 'companies') {
    const contact = nested(row.contact);
    const user = nested(row.user);
    fields.push(
      [copy.name, row.name ?? row.companyName],
      [copy.email, contact.email ?? user.email],
      [copy.companyStatus, row.verificationStatus],
      [copy.created, row.createdAt],
      [copy.details, row.description],
      ['Website', row.website],
      ['Location', row.location],
    );
  } else if (section === 'reports') {
    const target = nested(row.target);
    const reporter = nested(row.reporter);
    fields.push(
      [copy.target, target.title ?? target.displayName ?? row.targetId],
      [copy.statusLabel, row.status],
      [copy.reasonLabel, row.reason],
      [copy.reporter, reporter.email],
      [copy.date, row.createdAt],
      [copy.details, row.details],
      [copy.note, row.adminNote],
    );
  } else if (section === 'closures') {
    const user = nested(row.user);
    fields.push(
      [copy.email, user.email],
      [copy.accountStatus, user.accountStatus],
      [copy.statusLabel, row.status],
      [copy.lastAttempt, row.attempts],
      [copy.nextRetry, row.nextAttemptAt],
      [copy.details, row.lastError],
    );
  } else if (section === 'learning' && kind === 'skills') {
    const counts = nested(row._count);
    fields.push(
      [copy.name, row.name],
      [copy.statusLabel, row.isActive === true ? copy.active : copy.inactive],
      [
        locale === 'vi' ? 'Hồ sơ kỹ năng' : 'Profile references',
        counts.freelancerSkills,
      ],
      [locale === 'vi' ? 'Tin tuyển dụng' : 'Job references', counts.jobSkills],
      [
        locale === 'vi' ? 'Nghề nghiệp' : 'Occupation mappings',
        counts.occupationSkills,
      ],
    );
  } else if (section === 'learning' && kind === 'occupations') {
    const labels = Array.isArray(row.labels) ? row.labels.map(nested) : [];
    const skills = Array.isArray(row.skills) ? row.skills.map(nested) : [];
    fields.push(
      [copy.code, row.code],
      [copy.slug, row.slug],
      [locale === 'vi' ? 'Nhóm nghề' : 'Category', row.category],
      [copy.statusLabel, row.isActive === true ? copy.active : copy.inactive],
      [
        copy.skills,
        skills.map((entry) => toText(nested(entry.skill).name)).join(', '),
      ],
      [
        copy.details,
        labels
          .map((label) => `${toText(label.locale)}: ${toText(label.name)}`)
          .join('\n'),
      ],
    );
  } else if (section === 'learning' && kind === 'paths') {
    const occupation = nested(row.targetOccupation);
    fields.push(
      [copy.titleLabel, row.title],
      [copy.slug, row.slug],
      [copy.statusLabel, row.status],
      [
        locale === 'vi' ? 'Nghề nghiệp mục tiêu' : 'Target occupation',
        occupation.code,
      ],
      [
        locale === 'vi' ? 'Người học' : 'Enrollments',
        nested(row._count).enrollments,
      ],
      [copy.details, row.description],
    );
  } else if (section === 'learning' && kind === 'resources') {
    fields.push(
      [copy.titleLabel, row.title],
      [copy.type, row.resourceType],
      [locale === 'vi' ? 'Nhà cung cấp' : 'Provider', row.provider],
      ['URL', row.canonicalUrl],
      [locale === 'vi' ? 'Ngôn ngữ' : 'Language', row.languageCode],
      [copy.statusLabel, row.isActive === true ? copy.active : copy.inactive],
      [
        locale === 'vi' ? 'Số bài học đang dùng' : 'Path steps',
        nested(row._count).steps,
      ],
    );
  } else {
    for (const [key, value] of Object.entries(row)) {
      if (
        [
          'id',
          'createdAt',
          'updatedAt',
          'description',
          'status',
          'isActive',
          'name',
          'title',
          'email',
        ].includes(key)
      )
        fields.push([key, value]);
      if (fields.length >= 10) break;
    }
  }
  const aliases = Array.isArray(row.aliases) ? row.aliases.map(nested) : [];
  const steps = Array.isArray(row.steps) ? row.steps.map(nested) : [];
  const statusEvents = Array.isArray(row.statusEvents)
    ? row.statusEvents.map(nested)
    : [];
  const companyJobs = Array.isArray(row.jobs) ? row.jobs.map(nested) : [];
  const companyMembers = Array.isArray(row.memberships)
    ? row.memberships.map((entry) => nested(nested(entry).user))
    : [];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields
          .filter(
            ([, value]) =>
              value !== null && value !== undefined && value !== '',
          )
          .map(([key, value]) => (
            <div className="min-w-0 rounded-md border p-3" key={key}>
              <p className="text-xs text-muted-foreground">{key}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                {value instanceof Date ||
                (typeof value === 'string' &&
                  [
                    'createdAt',
                    'updatedAt',
                    'requestedAt',
                    'nextAttemptAt',
                  ].includes(String(key)))
                  ? displayDate(value, locale)
                    : typeof value === 'string' &&
                        (String(key).toLowerCase().includes('status') ||
                          String(key) === copy.status)
                      ? statusLabel(value, locale)
                    : typeof value === 'object'
                    ? JSON.stringify(value)
                    : String(value)}
              </p>
            </div>
          ))}
      </div>
      {section === 'jobs' && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">
            {locale === 'vi' ? 'Lịch sử trạng thái' : 'Status history'}
          </h3>
          {statusEvents.length ? (
            statusEvents.map((event) => (
              <div key={toText(event.id)} className="rounded-md border p-3">
                <p className="text-sm font-medium">
                  {statusLabel(toText(event.fromStatus), locale)} → {statusLabel(toText(event.toStatus), locale)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {toText(nested(event.actor).displayName)} ·{' '}
                  {displayDate(event.createdAt, locale)}
                </p>
                {toText(event.reason) && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                    {toText(event.reason)}
                  </p>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">{copy.noData}</p>
          )}
        </div>
      )}
      {section === 'companies' &&
        (companyJobs.length > 0 || companyMembers.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {companyMembers.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  {locale === 'vi'
                    ? 'Thành viên liên hệ'
                    : 'Organization members'}
                </h3>
                {companyMembers.map((member) => (
                  <p
                    key={toText(member.id)}
                    className="rounded-md border p-3 text-sm"
                  >
                    {toText(member.displayName)} · {toText(member.email)}
                  </p>
                ))}
              </div>
            )}
            {companyJobs.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  {locale === 'vi' ? 'Tin gần đây' : 'Recent jobs'}
                </h3>
                {companyJobs.map((job) => (
                  <p
                    key={toText(job.id)}
                    className="rounded-md border p-3 text-sm"
                  >
                    {toText(job.title)}{' '}
                    <span className="text-muted-foreground">
                      · {statusLabel(toText(job.status), locale)}
                    </span>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      {section === 'learning' && kind === 'skills' && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">
            {locale === 'vi' ? 'Tên gọi khác' : 'Aliases'}
          </h3>
          {aliases.length ? (
            aliases.map((alias) => (
              <div
                key={toText(alias.id)}
                className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
              >
                <span className="min-w-0 text-sm">
                  {toText(alias.alias)}{' '}
                  <span className="text-xs text-muted-foreground">
                    {toText(alias.locale)}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onRemoveAlias(toText(alias.id), toText(alias.alias))
                  }
                >
                  {locale === 'vi' ? 'Gỡ' : 'Remove'}
                </Button>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">{copy.noData}</p>
          )}
        </div>
      )}
      {section === 'learning' && kind === 'paths' && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">
            {locale === 'vi' ? 'Các bước học' : 'Learning steps'}
          </h3>
          {steps.length ? (
            steps
              .sort(
                (left, right) => Number(left.position) - Number(right.position),
              )
              .map((step) => (
                <div key={toText(step.id)} className="rounded-md border p-3">
                  <p className="text-sm font-medium">
                    {String(step.position)}. {toText(step.title)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {toText(nested(step.skill).name)}
                    {step.estimatedMinutes
                      ? ` · ${step.estimatedMinutes} min`
                      : ''}
                  </p>
                  {toText(step.objective) && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                      {toText(step.objective)}
                    </p>
                  )}
                  {toText(nested(step.resource).title) && (
                    <a
                      className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline"
                      href={toText(nested(step.resource).canonicalUrl)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {toText(nested(step.resource).title)} ↗
                    </a>
                  )}
                </div>
              ))
          ) : (
            <p className="text-sm text-muted-foreground">{copy.noData}</p>
          )}
        </div>
      )}
    </div>
  );
}
