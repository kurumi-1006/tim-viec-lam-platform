import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';

export function SiteFooter({ locale }: { locale: string }) {
  const en = locale === 'en';

  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto grid w-[min(1180px,calc(100%-40px))] gap-x-8 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.25fr_repeat(4,minmax(0,1fr))] lg:gap-10 lg:py-14">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link className="inline-flex" href="/" aria-label="Tìm Việc Làm home">
            <BrandLogo markClassName="size-10" wordmarkClassName="text-xl" />
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-6 text-muted-foreground">
            {en
              ? 'Job opportunities and career development in one place.'
              : 'Cơ hội việc làm và phát triển nghề nghiệp ở cùng một nơi.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <Link className="inline-flex min-h-11 items-center text-primary hover:underline" href="/jobs">
              {en ? 'Find a job' : 'Tìm việc'}
            </Link>
            <Link className="inline-flex min-h-11 items-center text-primary hover:underline" href="/dashboard?tab=jobs&create=job">
              {en ? 'Post a job' : 'Đăng tuyển'}
            </Link>
          </div>
        </div>

        <FooterColumn title={en ? 'For candidates' : 'Cho ứng viên'} links={[
          { label: en ? 'Browse jobs' : 'Tìm việc làm', href: '/jobs' },
          { label: en ? 'Explore fields' : 'Tìm theo lĩnh vực', href: '/#categories-heading' },
          { label: en ? 'Career space' : 'Không gian nghề nghiệp', href: '/dashboard' },
        ]} />
        <FooterColumn title={en ? 'For employers' : 'Cho nhà tuyển dụng'} links={[
          { label: en ? 'Post an opportunity' : 'Đăng cơ hội', href: '/dashboard?tab=jobs&create=job' },
          { label: en ? 'Manage hiring' : 'Quản lý tuyển dụng', href: '/dashboard?tab=overview' },
          { label: en ? 'Browse opportunities' : 'Xem cơ hội đang mở', href: '/jobs' },
        ]} />
        <FooterColumn title={en ? 'About Tìm Việc Làm' : 'Về Tìm Việc Làm'} links={[
          { label: en ? 'About us' : 'Giới thiệu', href: '/#about' },
        ]} />
        <FooterColumn title={en ? 'Explore' : 'Khám phá'} links={[
          { label: en ? 'Freelance projects' : 'Dự án freelance', href: '/jobs?category=FREELANCE' },
          { label: en ? 'Internships' : 'Việc làm thực tập', href: '/jobs?q=intern' },
          { label: en ? 'All opportunities' : 'Tất cả cơ hội', href: '/jobs' },
        ]} />
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex w-[min(1180px,calc(100%-40px))] flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Tìm Việc Làm · {en ? 'All rights reserved.' : 'Bảo lưu mọi quyền.'}</p>
          <p>{en ? 'Jobs, freelance, and career growth in one place.' : 'Việc làm, freelance và phát triển nghề nghiệp ở cùng một nơi.'}</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <ul className="mt-4 grid gap-3">
        {links.map((link) => (
          <li key={`${link.href}-${link.label}`}>
            <Link className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-primary" href={link.href}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
