import Link from 'next/link';
import { getLocale } from 'next-intl/server';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default async function NotFound() {
	const locale = await getLocale();
	const en = locale === 'en';
	return (
		<main className="grid min-h-[70vh] place-items-center bg-background px-4 py-12">
			<section className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-9">
				<span className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-muted-foreground"><SearchX aria-hidden="true" className="size-7" /></span>
				<p className="mt-5 text-sm font-semibold text-primary">404</p>
				<h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{en ? 'We could not find this page' : 'Không tìm thấy trang này'}</h1>
				<p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
					{en ? 'The link may be outdated, or the page may have been removed. Check the address or return to the job list.' : 'Đường dẫn có thể đã cũ hoặc nội dung đã được gỡ. Hãy kiểm tra lại địa chỉ hoặc quay lại danh sách việc làm.'}
				</p>
				<div className="mt-6 flex flex-wrap justify-center gap-3">
					<Button asChild variant="outline"><Link href={en ? '/en' : '/'}><ArrowLeft aria-hidden="true" className="size-4" />{en ? 'Home' : 'Trang chủ'}</Link></Button>
					<Button asChild><Link href={en ? '/en/jobs' : '/jobs'}>{en ? 'Browse jobs' : 'Tìm việc làm'}</Link></Button>
				</div>
			</section>
		</main>
	);
}
