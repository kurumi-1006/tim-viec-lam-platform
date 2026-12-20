'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AdminCopy, AdminSection } from './admin-console';

export function FilterSelect({
  section,
  kind,
  value,
  onChange,
  copy,
}: {
  section: AdminSection;
  kind: string;
  value: string;
  onChange: (value: string) => void;
  copy: AdminCopy;
}) {
  let options: [string, string][] = [['ALL', copy.allStatuses]];
  if (section === 'jobs')
    options = [
      ['ALL', copy.allStatuses],
      ...[
        'DRAFT',
        'OPEN',
        'PAUSED',
        'EXPIRED',
        'IN_PROGRESS',
        'COMPLETED',
        'CANCELLED',
      ].map((item) => [item, item] as [string, string]),
      ['EMPLOYMENT', copy.jobs],
      ['FREELANCE', 'Freelance'],
    ];
  if (section === 'users')
    options = [
      ['ALL', copy.allStatuses],
      ...['ACTIVE', 'SUSPENDED', 'CLOSING', 'CLOSED'].map(
        (item) => [item, item] as [string, string],
      ),
      ['FREELANCER', 'Freelancer'],
      ['CLIENT', copy.employer],
    ];
  if (section === 'companies')
    options = [
      ['ALL', copy.allStatuses],
      ...['PENDING', 'VERIFIED', 'REJECTED', 'UNVERIFIED'].map(
        (item) => [item, item] as [string, string],
      ),
    ];
  if (section === 'reports')
    options = [
      ['ALL', copy.allStatuses],
      ...['PENDING', 'REVIEWED', 'DISMISSED'].map(
        (item) => [item, item] as [string, string],
      ),
      ['JOB', copy.jobs],
      ['USER', copy.users],
    ];
  if (section === 'learning')
    options =
      kind === 'skills' || kind === 'occupations' || kind === 'resources'
        ? [
            ['ALL', copy.all],
            ['ACTIVE', copy.active],
            ['INACTIVE', copy.inactive],
          ]
        : [
            ['ALL', copy.all],
            ['DRAFT', copy.draft],
            ['PUBLISHED', copy.published],
            ['ARCHIVED', copy.archive],
          ];
  if (section === 'finance')
    options = [
      ['ALL', copy.allStatuses],
      ...(kind === 'payments'
        ? ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED']
        : ['PENDING', 'COMPLETED', 'FAILED']
      ).map((item) => [item, item] as [string, string]),
    ];
  if (section === 'closures')
    options = [
      ['ALL', copy.allStatuses],
      ...['PENDING', 'PROCESSING', 'FAILED', 'COMPLETED'].map(
        (item) => [item, item] as [string, string],
      ),
    ];
  if (section === 'activity')
    options = [
      ['ALL', copy.all],
      ...[
        'Job',
        'User',
        'ClientProfile',
        'Organization',
        'Report',
        'Skill',
        'Occupation',
        'LearningPath',
        'LearningResource',
      ].map((item) => [item, item] as [string, string]),
    ];
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-44" aria-label={copy.status}>
        <SelectValue placeholder={copy.status} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([key, label]) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
