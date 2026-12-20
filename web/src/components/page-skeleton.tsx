import { Skeleton } from '@/components/ui/skeleton';
import { getLocale } from 'next-intl/server';

type PageSkeletonVariant = 'home' | 'jobs' | 'job-detail' | 'profile' | 'dashboard' | 'form' | 'auth' | 'status';

function HeaderSkeleton() {
	return <header aria-hidden="true" className="flex h-16 items-center justify-between border-b border-border px-5 sm:px-8"><Skeleton className="h-9 w-36" /><div className="hidden items-center gap-5 md:flex"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-24" /><Skeleton className="h-9 w-24" /></div><Skeleton className="size-9 md:hidden" /></header>;
}

function SectionBars({ count = 3 }: { count?: number }) {
	return <div className="space-y-3">{Array.from({ length: count }, (_, index) => <Skeleton key={index} className="h-4 w-full" />)}</div>;
}

function JobCards({ count = 4 }: { count?: number }) {
	return <div className="space-y-4">{Array.from({ length: count }, (_, index) => <div key={index} className="rounded-xl border border-border bg-card p-5"><div className="flex gap-4"><Skeleton className="size-12 shrink-0 rounded-lg" /><div className="min-w-0 flex-1 space-y-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/3" /><SectionBars count={2} /><div className="flex gap-2"><Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-6 w-24 rounded-full" /></div></div></div></div>)}</div>;
}

export async function PageSkeleton({ variant }: { variant: PageSkeletonVariant }) {
	const locale = await getLocale();
	const label = locale === 'vi' ? 'Đang tải nội dung trang' : 'Loading page content';
	return (
		<div className="min-h-screen bg-background" role="status" aria-live="polite" aria-busy="true">
			<span className="sr-only">{label}</span>
			<HeaderSkeleton />
			<main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
				{variant === 'home' && <>
					<section className="grid gap-10 rounded-2xl bg-muted/40 p-6 sm:p-10 lg:grid-cols-2 lg:items-center"><div className="space-y-5"><Skeleton className="h-4 w-52" /><Skeleton className="h-12 w-full max-w-xl" /><Skeleton className="h-12 w-4/5 max-w-lg" /><Skeleton className="h-5 w-3/4" /><div className="grid gap-2 pt-2 sm:grid-cols-[1fr_1fr_auto]"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12 w-32" /></div></div><Skeleton className="hidden aspect-[4/3] w-full rounded-xl sm:block" /></section>
					<section className="space-y-5"><Skeleton className="h-8 w-64" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div></section>
					<section className="space-y-5"><Skeleton className="h-8 w-72" /><div className="grid gap-4 lg:grid-cols-2"><JobCards count={4} /></div></section>
				</>}
				{variant === 'jobs' && <>
					<div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-5 w-full max-w-2xl" /></div>
					<div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]"><div className="space-y-5 rounded-xl border p-5"><Skeleton className="h-6 w-32" />{Array.from({ length: 6 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-10 w-full" /></div>)}</div><div className="space-y-4"><Skeleton className="h-10 w-full" /><JobCards count={5} /></div></div>
				</>}
				{variant === 'job-detail' && <>
					<section className="rounded-2xl bg-muted/40 p-6 sm:p-9"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><Skeleton className="size-16 rounded-xl" /><div className="flex-1 space-y-3"><Skeleton className="h-8 w-full max-w-xl" /><Skeleton className="h-5 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div><Skeleton className="h-11 w-36" /></div></section>
					<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"><section className="space-y-8 rounded-xl border p-6"><Skeleton className="h-7 w-52" /><SectionBars count={5} /><Skeleton className="h-7 w-48" /><SectionBars count={6} /><Skeleton className="h-7 w-56" /><SectionBars count={4} /></section><aside className="space-y-5"><div className="space-y-5 rounded-xl bg-muted/50 p-6"><Skeleton className="h-6 w-36" />{Array.from({ length: 6 }, (_, i) => <div key={i} className="flex gap-3"><Skeleton className="size-5" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-3/4" /></div></div>)}</div><Skeleton className="h-48 rounded-xl" /></aside></div>
				</>}
				{variant === 'profile' && <>
					<section className="rounded-2xl border p-6 sm:p-8"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><Skeleton className="size-24 rounded-full" /><div className="flex-1 space-y-3"><Skeleton className="h-8 w-72 max-w-full" /><Skeleton className="h-5 w-96 max-w-full" /><Skeleton className="h-4 w-64 max-w-full" /></div><Skeleton className="h-10 w-32" /></div></section>
					<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"><section className="space-y-6">{Array.from({ length: 3 }, (_, i) => <div key={i} className="space-y-4 rounded-xl border p-6"><Skeleton className="h-6 w-48" /><SectionBars count={4} /></div>)}</section><aside className="space-y-4"><Skeleton className="h-52 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></aside></div>
				</>}
				{variant === 'dashboard' && <>
					<div className="flex flex-wrap gap-2 border-b pb-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-24" />)}</div>
					<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
					<div className="grid gap-6 lg:grid-cols-[1.4fr_.8fr]"><Skeleton className="h-80 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div><Skeleton className="h-56 rounded-xl" />
				</>}
				{variant === 'form' && <div className="mx-auto w-full max-w-4xl space-y-6"><div className="space-y-3"><Skeleton className="h-9 w-72" /><Skeleton className="h-5 w-full max-w-2xl" /></div><div className="space-y-6 rounded-xl border p-6 sm:p-8">{Array.from({ length: 7 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className={i === 2 ? 'h-32 w-full' : 'h-11 w-full'} /></div>)}<Skeleton className="h-11 w-36" /></div></div>}
				{variant === 'auth' && <div className="mx-auto mt-10 w-full max-w-md space-y-6 rounded-2xl border p-8"><Skeleton className="mx-auto size-12 rounded-xl" /><Skeleton className="mx-auto h-8 w-52" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-4 w-3/4" /></div>}
				{variant === 'status' && <div className="mx-auto mt-10 w-full max-w-xl space-y-5 rounded-2xl border p-8 text-center"><Skeleton className="mx-auto size-14 rounded-full" /><Skeleton className="mx-auto h-7 w-64 max-w-full" /><Skeleton className="mx-auto h-4 w-full max-w-md" /><Skeleton className="mx-auto h-4 w-4/5 max-w-sm" /><Skeleton className="mx-auto h-10 w-32" /></div>}
			</main>
		</div>
	);
}
