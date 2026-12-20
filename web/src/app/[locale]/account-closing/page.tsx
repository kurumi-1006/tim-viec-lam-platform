import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { CheckCircle2, Clock3 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { BrandLogo } from '@/components/brand-logo';

export const metadata: Metadata = {
  title: 'Account closure requested',
  robots: { index: false, follow: false },
};

export default async function AccountClosingPage() {
  const locale = await getLocale();
  const en = locale === 'en';
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/50 px-4 py-12">
      <Card className="w-full max-w-xl rounded-xl border-border shadow-none">
        <CardContent className="p-7 text-center sm:p-10">
          <div className="mb-8 flex justify-center"><BrandLogo /></div>
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 aria-hidden="true" className="size-7" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
            {en ? 'Account closure requested' : 'Đã tiếp nhận yêu cầu đóng tài khoản'}
          </h1>
          <p className="mt-3 leading-7 text-muted-foreground">
            {en
              ? 'Your active sessions have been revoked. Uploaded resumes and saved AI data are queued for deletion. Some profile details and service-history records may be retained.'
              : 'Các phiên đăng nhập đã bị thu hồi. CV đã tải lên và dữ liệu AI đã lưu được đưa vào hàng đợi xóa. Một số thông tin hồ sơ và lịch sử sử dụng dịch vụ có thể được lưu lại.'}
          </p>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Clock3 aria-hidden="true" className="size-4" />
            {en ? 'This page can be closed.' : 'Bạn có thể đóng trang này.'}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
