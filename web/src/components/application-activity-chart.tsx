'use client';

import { useMemo } from 'react';
import { useLocale } from 'next-intl';
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

type Application = { createdAt: string };

export function ApplicationActivityChart({
  applications,
  className,
  description,
}: {
  applications: Application[];
  className?: string;
  description?: string;
}) {
  const locale = useLocale();
  const en = locale === 'en';
  const data = useMemo(() => {
    const dayLabel = new Intl.DateTimeFormat(en ? 'en-US' : 'vi-VN', {
      weekday: 'short',
    });
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const count = applications.filter((application) => {
        const appliedAt = new Date(application.createdAt);
        return `${appliedAt.getFullYear()}-${appliedAt.getMonth()}-${appliedAt.getDate()}` === key;
      }).length;
      return { day: dayLabel.format(date), applications: count };
    });
  }, [applications, en]);

  return (
    <Card className={`rounded-xl shadow-none ${className ?? ''}`}>
      <CardHeader>
        <CardTitle className="text-base">
          {en ? 'Application activity' : 'Hoạt động ứng tuyển'}
        </CardTitle>
        <CardDescription>
          {description ?? (en
            ? 'Applications received during the last seven days.'
            : 'Số hồ sơ nhận được trong bảy ngày gần đây.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          className="h-52 w-full min-w-0 aspect-auto"
          config={{
            applications: {
              label: en ? 'Applications' : 'Hồ sơ',
              color: 'var(--chart-1)',
            },
          }}
        >
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={32} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Area
              dataKey="applications"
              type="monotone"
              stroke="var(--color-applications)"
              fill="var(--color-applications)"
              fillOpacity={0.14}
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
