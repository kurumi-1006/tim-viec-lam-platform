'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useEffect } from 'react';
import { CircleAlert, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function LocaleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	const locale = useLocale();
	const en = locale === 'en';

	useEffect(() => {
		console.error('Tìm Việc Làm page error', { digest: error.digest });
	}, [error]);

	return (
		<main className="grid min-h-[70vh] place-items-center bg-background px-4 py-12">
			<section role="alert" className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-9">
				<span className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/10 text-destructive"><CircleAlert aria-hidden="true" className="size-7" /></span>
				<p className="mt-5 text-sm font-medium text-primary">{en ? 'Something went wrong' : 'Đã xảy ra sự cố'}</p>
				<h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{en ? 'This page could not be loaded' : 'Trang này chưa thể tải'}</h1>
				<p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
					{en
						? 'The page failed to display. Check your connection and reload it. If you just submitted a change, verify its current status before submitting again. If the issue continues, contact support with the reference code below.'
						: 'Trang chưa thể hiển thị. Hãy kiểm tra kết nối rồi tải lại. Nếu bạn vừa gửi thay đổi, hãy kiểm tra trạng thái hiện tại trước khi gửi lại. Nếu lỗi vẫn tiếp diễn, liên hệ hỗ trợ và gửi mã tham chiếu bên dưới.'}
				</p>
				{error.digest && <p className="mt-4 text-xs text-muted-foreground">{en ? 'Reference code' : 'Mã tham chiếu'}: <code className="rounded bg-muted px-1.5 py-1">{error.digest}</code></p>}
				<div className="mt-6 flex flex-wrap justify-center gap-3">
					<Button onClick={reset}><RefreshCw aria-hidden="true" className="size-4" />{en ? 'Try again' : 'Thử lại'}</Button>
					<Button asChild variant="outline"><Link href={en ? '/en' : '/'}><Home aria-hidden="true" className="size-4" />{en ? 'Go to home' : 'Về trang chủ'}</Link></Button>
				</div>
			</section>
		</main>
	);
}
