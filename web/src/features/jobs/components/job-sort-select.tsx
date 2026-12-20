'use client';

import { useLocale } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function JobSortSelect({ value }: { value: 'newest' | 'oldest' }) {
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();

  function changeSort(nextValue: string | null) {
    if (!nextValue || (nextValue !== 'newest' && nextValue !== 'oldest')) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('sortOrder', nextValue);
    params.delete('page');
    const query = params.toString();
    const pathname = window.location.pathname;
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <Select value={value} onValueChange={changeSort}>
      <SelectTrigger
        aria-label={locale === 'en' ? 'Sort jobs by date' : 'Sắp xếp việc làm theo ngày đăng'}
        className="w-40"
      >
        <SelectValue>
          {value === 'newest'
            ? locale === 'en' ? 'Newest first' : 'Mới nhất'
            : locale === 'en' ? 'Oldest first' : 'Cũ nhất'}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="newest">{locale === 'en' ? 'Newest first' : 'Mới nhất'}</SelectItem>
        <SelectItem value="oldest">{locale === 'en' ? 'Oldest first' : 'Cũ nhất'}</SelectItem>
      </SelectContent>
    </Select>
  );
}
