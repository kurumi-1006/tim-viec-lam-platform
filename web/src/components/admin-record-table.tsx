'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { statusLabel } from '@/lib/status-labels';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { AdminCopy, AdminRow, AdminRowAction, PageData } from './admin-console';

function displayDate(value: unknown, locale: string) {
  if (typeof value !== 'string' && !(value instanceof Date)) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function statusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (['OPEN', 'ACTIVE', 'VERIFIED', 'SUCCEEDED', 'COMPLETED', 'PUBLISHED'].includes(status)) return 'default';
  if (['PENDING', 'DRAFT', 'PAUSED', 'REVIEWING', 'SHORTLISTED', 'PROCESSING'].includes(status)) return 'secondary';
  if (['SUSPENDED', 'REJECTED', 'FAILED', 'CANCELLED', 'CLOSED'].includes(status)) return 'destructive';
  return 'outline';
}

function LoadingTable() {
  return (
    <div className="space-y-2 rounded-lg border p-4" aria-busy="true">
      <Skeleton className="h-8 w-full" />
      {Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-12 w-full" />)}
    </div>
  );
}

export function AdminRecordTable({
  pageData,
  loading,
  page,
  locale,
  copy,
  getRowAction,
  statusFor,
  titleFor,
  subtitleFor,
  onOpenDetails,
  onRowAction,
  onPageChange,
}: {
  pageData: PageData | null;
  loading: boolean;
  page: number;
  locale: string;
  copy: AdminCopy;
  getRowAction: (row: AdminRow) => AdminRowAction[];
  statusFor: (row: AdminRow) => string;
  titleFor: (row: AdminRow) => string;
  subtitleFor: (row: AdminRow) => string;
  onOpenDetails: (row: AdminRow) => void;
  onRowAction: (row: AdminRow, operation: 'alias' | 'edit' | 'map' | 'primary' | 'secondary') => void;
  onPageChange: (page: number) => void;
}) {
  if (loading && !pageData) return <LoadingTable />;
  if (!pageData)
    return (
      <Card className="shadow-none">
        <CardContent className="p-6 text-sm text-muted-foreground">{copy.noData}</CardContent>
      </Card>
    );

  const rows = pageData.items;
  return (
    <Card className="overflow-hidden shadow-none">
      <div className="flex flex-col gap-2 border-b px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>{pageData.total.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')} {copy.records}</span>
        <span>{copy.pages} {pageData.pages || 1}</span>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{copy.name}</TableHead>
            <TableHead>{copy.statusLabel}</TableHead>
            <TableHead>{copy.created}</TableHead>
            <TableHead className="text-right">{copy.actions}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const actions = getRowAction(row);
            const status = statusFor(row);
            return (
              <TableRow key={row.id}>
                <TableCell className="min-w-56 whitespace-normal">
                  <button
                    className="text-left font-medium text-foreground hover:text-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onOpenDetails(row)}
                    type="button"
                  >
                    {titleFor(row)}
                  </button>
                  <p className="mt-1 max-w-xl truncate text-xs text-muted-foreground">{subtitleFor(row)}</p>
                </TableCell>
                <TableCell><Badge variant={statusVariant(status)}>{statusLabel(status, locale)}</Badge></TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {displayDate(row.createdAt ?? row.requestedAt, locale)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => onOpenDetails(row)}>{copy.view}</Button>
                    {actions.map((action) => {
                      const operation = action.alias ? 'alias'
                        : action.edit ? 'edit'
                          : action.map ? 'map'
                            : action.primary ? 'primary' : 'secondary';
                      return (
                        <Button
                          key={action.label}
                          size="sm"
                          variant={action.primary ? 'default' : 'outline'}
                          onClick={() => onRowAction(row, operation)}
                        >
                          {action.label}
                        </Button>
                      );
                    })}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="h-28 text-center text-muted-foreground">{copy.noData}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <div className="flex items-center justify-between border-t px-4 py-3">
        <span className="text-xs text-muted-foreground">{copy.records}: {pageData.total}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => onPageChange(Math.max(1, page - 1))}>
            <ChevronLeft className="mr-1 size-4" />{copy.previous}
          </Button>
          <Button variant="outline" size="sm" disabled={page >= Math.max(1, pageData.pages) || loading} onClick={() => onPageChange(page + 1)}>
            {copy.next}<ChevronRight className="ml-1 size-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
