import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesColumnIncreasing,
  Check,
  Code2,
  Coins,
  GraduationCap,
  Headset,
  Laptop,
  MapPin,
  Megaphone,
  Palette,
  Search,
  UsersRound,
  Wallet,
  Clock3,
} from 'lucide-react';
import { getLocale } from 'next-intl/server';
import { SiteHeader } from '@/components/site-header';
import { JobMatchFeed } from '@/components/job-match-feed';
import { JobVisual } from '@/components/job-visual';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/async-state';
import { RetryButton } from '@/components/retry-button';
import { getJobSummary, formatMoney, type Job } from '@/lib/api';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const categories = [
  { vi: 'Công nghệ', en: 'Technology', query: 'developer', icon: Code2 },
  { vi: 'Marketing', en: 'Marketing', query: 'marketing', icon: Megaphone },
  { vi: 'Thiết kế', en: 'Design', query: 'design', icon: Palette },
  { vi: 'Kinh doanh', en: 'Business', query: 'business', icon: ChartNoAxesColumnIncreasing },
  { vi: 'Nhân sự', en: 'Human resources', query: 'human resources', icon: UsersRound },
  { vi: 'Thực tập', en: 'Internships', query: 'intern', icon: GraduationCap },
  { vi: 'Tài chính', en: 'Finance', query: 'finance', icon: Coins },
  { vi: 'Chăm sóc khách hàng', en: 'Customer service', query: 'customer service', icon: Headset },
  { vi: 'Freelance', en: 'Freelance', query: 'category=FREELANCE', icon: Laptop },
];

const careerNotes = [
  {
    titleVi: 'Chuẩn bị gì trước một buổi phỏng vấn?',
    titleEn: 'How to prepare for a job interview',
    textVi: 'Tìm hiểu vị trí, chọn ví dụ sát với kinh nghiệm và chuẩn bị câu hỏi cho nhà tuyển dụng.',
    textEn: 'Research the role, choose examples from your experience, and prepare questions for the employer.',
    image: 'photo-1521737711867-e3b97375f902',
    query: 'interview',
  },
  {
    titleVi: 'Viết CV tập trung vào kết quả',
    titleEn: 'Write a CV that shows your impact',
    textVi: 'Nêu rõ bạn đã làm gì, sử dụng kỹ năng nào và kết quả tạo ra cho đội ngũ.',
    textEn: 'Show what you did, the skills you used, and the outcome for your team.',
    image: 'photo-1497366754035-f200968a6e72',
    query: 'design',
  },
  {
    titleVi: 'Tìm công việc phù hợp với kỹ năng',
    titleEn: 'Find roles that fit your skills',
    textVi: 'Đọc kỹ yêu cầu, đối chiếu với thế mạnh hiện có và chọn bước tiếp theo thực tế.',
    textEn: 'Read the requirements, compare them with your strengths, and choose a practical next step.',
    image: 'photo-1524504388940-b1c1722653e1',
    query: 'jobs',
  },
];

export default async function Home() {
  const [locale, result] = await Promise.all([
    getLocale(),
    getJobSummary().then((summary) => ({ summary, unavailable: false as const })).catch(() => ({ summary: null, unavailable: true as const })),
  ]);
  const summary = result.summary;
  const jobs: Job[] = summary?.featuredJobs ?? [];
  const en = locale === 'en';
  const featuredJobs = jobs;
  const companies = [...new Set(jobs.map((job) => job.client?.companyName).filter((name): name is string => Boolean(name)))].slice(0, 6);
  const totals = summary?.totals ?? { openJobs: 0, companies: 0, remoteJobs: 0 };
  const formatTotal = (value: number) => result.unavailable
    ? '—'
    : value.toLocaleString(locale === 'en' ? 'en-US' : 'vi-VN');

  const copy = en
    ? {
        heroLead: 'Jobs, freelance, and career growth',
        heroTitle: 'Find work that fits your next step.',
        heroText: 'Search by role, skill, location, or work style.',
        role: 'Job title, skill, or company', place: 'City or remote', find: 'Find jobs',
        popular: 'Popular searches', popularTerms: ['Developer', 'Design', 'Internship'], latest: 'Recently listed', seeAll: 'View all jobs',
        browse: 'Browse by field', categories: 'Explore opportunities by field',
        featured: 'Roles worth a closer look', jobIntro: 'Open roles and projects listed on Tìm Việc Làm.',
        moreJobs: 'Explore all opportunities',
        careerEyebrow: 'CAREER DEVELOPMENT', careerTitle: 'More than a job search.',
        careerText: 'Bring your profile, career direction, and practice into one place. Use the tools that help you make your next move.',
        benefit1: 'Build your skills profile and CV', benefit2: 'Explore roles and identify skill gaps', benefit3: 'Practice for role-focused interviews',
        careerCta: 'Open your career space', companiesEyebrow: 'HIRING ON TÌM VIỆC LÀM', companiesTitle: 'Companies posting opportunities',
        aboutLabel: 'A PLACE TO MOVE FORWARD', aboutTitle: 'A practical home for your next career step.',
        aboutText: 'Find employment and freelance work, keep your career profile in one place, and connect with employers when you are ready.',
        aboutPoints: ['Search by role, skill, and location', 'Keep your career information organized', 'Follow applications and conversations in your workspace'],
        jobsLive: 'opportunities listed', employers: 'employers represented', fields: 'fields to explore',
        remote: 'remote opportunities', notes: 'CAREER NOTES', noteTitle: 'A few useful next steps.', noteText: 'Straightforward guidance for your job search and career planning.',
        read: 'Explore roles', deviceTitle: 'Search whenever it works for you.', deviceText: 'Tìm Việc Làm works across desktop and mobile, so you can review opportunities wherever you are.',
        deviceCta: 'Browse opportunities', recruiterEyebrow: 'FOR EMPLOYERS', recruiterTitle: 'Meet people ready for their next step.',
        recruiterText: 'Share an open position and manage your hiring activity from one workspace.', postJob: 'Post a job',
        serviceUnavailable: 'We could not load current listings. Check your connection and try again. If the problem continues, the job service may be temporarily unavailable.',
        serviceUnavailableTitle: 'Current job listings are unavailable', noJobsTitle: 'No open listings right now', noJobsHint: 'New opportunities will appear here when employers post them.', tryAgain: 'Try again',
      }
    : {
        heroLead: 'Việc làm, freelance và cơ hội phát triển',
        heroTitle: 'Tìm cơ hội phù hợp với bạn.',
        heroText: 'Tìm theo vị trí, kỹ năng, địa điểm hoặc hình thức làm việc.',
        role: 'Chức danh, kỹ năng hoặc công ty', place: 'Thành phố hoặc từ xa', find: 'Tìm việc',
        popular: 'Tìm phổ biến', popularTerms: ['Lập trình viên', 'Thiết kế', 'Thực tập'], latest: 'Tin mới đăng', seeAll: 'Xem tất cả việc làm',
        browse: 'Tìm theo lĩnh vực', categories: 'Khám phá cơ hội theo lĩnh vực',
        featured: 'Những vị trí đáng xem', jobIntro: 'Các vị trí và dự án đang được đăng trên Tìm Việc Làm.',
        moreJobs: 'Xem tất cả cơ hội',
        careerEyebrow: 'PHÁT TRIỂN NGHỀ NGHIỆP', careerTitle: 'Không chỉ là tìm việc.',
        careerText: 'Tập hợp hồ sơ, định hướng nghề nghiệp và phần luyện tập ở cùng một nơi. Chọn công cụ hữu ích cho bước đi tiếp theo của bạn.',
        benefit1: 'Hoàn thiện hồ sơ năng lực và CV', benefit2: 'Khám phá vị trí và khoảng cách kỹ năng', benefit3: 'Luyện phỏng vấn theo vị trí cụ thể',
        careerCta: 'Mở không gian nghề nghiệp', companiesEyebrow: 'DOANH NGHIỆP ĐANG TUYỂN DỤNG', companiesTitle: 'Doanh nghiệp đang đăng tin tuyển dụng',
        aboutLabel: 'NƠI BẠN TIẾP TỤC PHÁT TRIỂN', aboutTitle: 'Đồng hành cùng bước tiến nghề nghiệp tiếp theo.',
        aboutText: 'Tìm việc làm và dự án freelance, lưu thông tin nghề nghiệp ở một nơi và kết nối với nhà tuyển dụng khi bạn sẵn sàng.',
        aboutPoints: ['Tìm theo vị trí, kỹ năng và địa điểm', 'Sắp xếp thông tin nghề nghiệp gọn gàng', 'Theo dõi đơn ứng tuyển và trao đổi trong không gian của bạn'],
        jobsLive: 'cơ hội đang hiển thị', employers: 'doanh nghiệp có tin đăng', fields: 'lĩnh vực để khám phá',
        remote: 'cơ hội làm từ xa', notes: 'GỢI Ý NGHỀ NGHIỆP', noteTitle: 'Một vài bước chuẩn bị hữu ích.', noteText: 'Gợi ý thực tế cho quá trình tìm việc và phát triển nghề nghiệp.',
        read: 'Khám phá việc làm', deviceTitle: 'Tìm kiếm thuận tiện trên mọi màn hình.', deviceText: 'Tìm Việc Làm hoạt động trên máy tính và điện thoại để bạn xem cơ hội ở bất cứ đâu.',
        deviceCta: 'Khám phá cơ hội', recruiterEyebrow: 'DÀNH CHO NHÀ TUYỂN DỤNG', recruiterTitle: 'Kết nối với ứng viên cho chặng đường tiếp theo.',
        recruiterText: 'Đăng vị trí đang tuyển và quản lý hoạt động tuyển dụng trong cùng một không gian.', postJob: 'Đăng tuyển',
        serviceUnavailable: 'Chưa tải được danh sách việc làm. Hãy kiểm tra kết nối và thử lại. Nếu tình trạng tiếp diễn, dịch vụ việc làm có thể đang tạm thời gián đoạn.',
        serviceUnavailableTitle: 'Danh sách việc làm hiện chưa khả dụng', noJobsTitle: 'Hiện chưa có tin đang tuyển', noJobsHint: 'Cơ hội mới sẽ xuất hiện ở đây khi nhà tuyển dụng đăng tin.', tryAgain: 'Thử lại',
      };

  return (
    <div className="min-h-screen bg-card text-foreground">
      <SiteHeader home />
      <main>
        <section className="bg-muted/30">
          <div className="mx-auto grid min-h-[500px] w-[min(1180px,calc(100%-40px))] grid-cols-1 items-center gap-10 py-12 md:py-14 lg:grid-cols-[1.08fr_.92fr] lg:gap-14">
            <div className="max-w-[640px]">
              <p className="mb-4 text-sm font-semibold text-primary">{copy.heroLead}</p>
              <h1 className="max-w-[620px] text-[clamp(2.5rem,4.5vw,3.75rem)] font-bold leading-[1.08] tracking-[-0.05em] text-foreground">{copy.heroTitle}</h1>
              <p className="mt-4 max-w-[520px] text-base leading-7 text-muted-foreground md:text-lg">{copy.heroText}</p>

              <form action="/jobs" className="mt-7 grid grid-cols-1 gap-2 rounded-xl border border-border bg-card p-2 shadow-sm md:grid-cols-[1.2fr_.9fr_auto] md:items-center">
                <label className="flex min-w-0 items-center gap-3 px-3">
                  <Search size={20} className="shrink-0 text-muted-foreground" />
                  <span className="sr-only">{copy.role}</span>
                  <Input name="q" aria-label={copy.role} className="border-0 px-0 shadow-none focus-visible:ring-0" placeholder={copy.role} />
                </label>
                <label className="flex min-w-0 items-center gap-3 border-border px-3 md:border-l">
                  <MapPin size={19} className="shrink-0 text-muted-foreground" />
                  <span className="sr-only">{copy.place}</span>
                  <Input name="location" aria-label={copy.place} className="border-0 px-0 shadow-none focus-visible:ring-0" placeholder={copy.place} />
                </label>
                <Button type="submit" size="lg" className="mx-1"><Search size={17} />{copy.find}</Button>
              </form>
              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="mr-1 font-semibold text-foreground">{copy.popular}:</span>
                {copy.popularTerms.map((query) => <Link key={query} className="rounded-full border border-border bg-card/70 px-3 py-1.5 transition hover:border-primary/30 hover:text-primary" href={`/jobs?q=${encodeURIComponent(query)}`}>{query}</Link>)}
              </div>
            </div>

            <div className="mx-auto hidden w-full max-w-[500px] sm:block">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-muted shadow-sm">
                <Image unoptimized loading="eager" src="https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=900&q=85" alt={en ? 'Professional in a suit' : 'Chân dung người đi làm trong trang phục công sở'} fill sizes="(max-width: 768px) 100vw, 500px" className="object-cover object-top" />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm">
                <p className="text-muted-foreground"><strong className="font-semibold text-foreground">{formatTotal(totals.openJobs)}</strong> {copy.jobsLive}</p>
                <Link className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline" href="/jobs">{copy.seeAll}<ArrowRight size={15} /></Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 md:py-20" aria-labelledby="categories-heading">
          <div className="mx-auto w-[min(1180px,calc(100%-40px))]">
            <SectionHeading id="categories-heading" eyebrow={copy.browse} title={copy.categories} action={copy.seeAll} href="/jobs" />
            <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map(({ vi, en: enLabel, query, icon: Icon }) => <Link href={query.startsWith('category=') ? `/jobs?${query}` : `/jobs?q=${encodeURIComponent(query)}`} key={query} className="group flex min-h-[112px] items-center gap-4 rounded-xl border border-border p-5 transition-colors hover:border-primary/30 hover:bg-accent/40">
                <span className="grid grid-cols-1 size-14 shrink-0 place-items-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-accent"><Icon size={25} strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1"><strong className="block text-[17px] font-semibold text-foreground">{en ? enLabel : vi}</strong><span className="mt-1 block text-sm text-muted-foreground">{en ? 'Explore open positions' : 'Khám phá vị trí phù hợp'}</span></span>
                <ArrowUpRight size={18} className="text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>)}
            </div>
          </div>
        </section>

        <section className="bg-background py-16 md:py-20" aria-labelledby="featured-heading">
          <div className="mx-auto w-[min(1180px,calc(100%-40px))]">
            <SectionHeading id="featured-heading" eyebrow={en ? 'OPEN OPPORTUNITIES' : 'CƠ HỘI ĐANG MỞ'} title={copy.featured} description={copy.jobIntro} href="/jobs" action={copy.seeAll} />
            {featuredJobs.length ? <div className="mt-9 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {featuredJobs.map((job) => <JobCard key={job.id} job={job} en={en} />)}
            </div> : <div className="mt-8">{result.unavailable
              ? <ErrorState title={copy.serviceUnavailableTitle} description={copy.serviceUnavailable} action={<RetryButton label={copy.tryAgain} />} />
              : <EmptyState title={copy.noJobsTitle} description={copy.noJobsHint} action={<Link className={buttonVariants({ variant: 'outline' })} href="/jobs">{copy.moreJobs}<ArrowRight size={16} /></Link>} />}</div>}
            <div className="mt-8 text-center"><Link className={buttonVariants({ variant: 'outline' })} href="/jobs">{copy.moreJobs}<ArrowRight size={16} /></Link></div>
          </div>
        </section>

        <section
          className="bg-muted/20 py-12 md:py-16"
          aria-label={en ? 'Personalized job matches' : 'Gợi ý việc làm phù hợp'}
        >
          <div className="mx-auto w-[min(1180px,calc(100%-40px))]">
            <JobMatchFeed />
          </div>
        </section>

        <section className="bg-muted py-16 md:py-20" aria-label={en ? 'Career tools' : 'Công cụ nghề nghiệp'}>
          <div className="mx-auto grid grid-cols-1 w-[min(1120px,calc(100%-40px))] items-center gap-10 md:grid-cols-[.65fr_1.35fr]">
            <div className="relative mx-auto h-[300px] w-full max-w-[430px] overflow-hidden rounded-xl bg-border md:h-[390px]">
              <Image unoptimized src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85" alt={en ? 'Colleagues working together around a table' : 'Đồng nghiệp cùng trao đổi công việc'} fill sizes="(max-width: 768px) 100vw, 430px" className="object-cover" />
            </div>
            <div className="md:pl-8">
              <p className="text-sm font-semibold text-primary">{copy.careerEyebrow}</p>
              <h2 className="mt-3 max-w-[600px] text-3xl font-bold tracking-[-0.04em] text-foreground md:text-[42px]">{copy.careerTitle}</h2>
              <p className="mt-4 max-w-[600px] leading-7 text-muted-foreground">{copy.careerText}</p>
              <ul className="mt-6 space-y-3">
                {[copy.benefit1, copy.benefit2, copy.benefit3].map((item) => <li key={item} className="flex items-start gap-3 text-sm leading-6 text-foreground"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-card text-primary"><Check size={14} /></span>{item}</li>)}
              </ul>
              <Link className={cn(buttonVariants({ className: 'mt-7' }))} href="/dashboard">{copy.careerCta}<ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>

        {companies.length > 0 && <section className="border-y border-border py-9">
          <div className="mx-auto flex w-[min(1180px,calc(100%-40px))] flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="shrink-0"><p className="text-xs font-semibold tracking-wide text-muted-foreground">{copy.companiesEyebrow}</p><h2 className="mt-1 text-lg font-semibold text-foreground">{copy.companiesTitle}</h2></div>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-sm font-semibold text-muted-foreground">{companies.map((company) => <span key={company}>{company}</span>)}</div>
          </div>
        </section>}

        <section id="about" className="py-16 md:py-20">
          <div className="mx-auto w-[min(1120px,calc(100%-40px))]">
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
              <div className="relative min-h-[340px] overflow-hidden rounded-xl bg-muted md:min-h-[460px]">
                <Image unoptimized src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=85" alt={en ? 'A bright, collaborative workplace' : 'Không gian làm việc sáng và cởi mở'} fill sizes="(max-width: 768px) 100vw, 560px" className="object-cover" />
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">{copy.aboutLabel}</p>
                <h2 className="mt-3 text-3xl font-bold leading-tight tracking-[-0.045em] text-foreground md:text-[42px]">{copy.aboutTitle}</h2>
                <p className="mt-5 leading-7 text-muted-foreground">{copy.aboutText}</p>
                <ul className="mt-6 space-y-4">{copy.aboutPoints.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-foreground"><Check size={18} className="mt-0.5 shrink-0 text-primary" />{item}</li>)}</ul>
                <Link className={cn(buttonVariants({ className: 'mt-8' }))} href="/jobs">{copy.find}<ArrowRight size={16} /></Link>
              </div>
            </div>
            <div className="mt-14 grid grid-cols-2 gap-5 border-t border-border pt-8 md:grid-cols-4">
              <Metric value={formatTotal(totals.openJobs)} label={copy.jobsLive} />
              <Metric value={formatTotal(totals.companies)} label={copy.employers} />
              <Metric value={categories.length.toLocaleString(en ? 'en-US' : 'vi-VN')} label={copy.fields} />
              <Metric value={formatTotal(totals.remoteJobs)} label={copy.remote} />
            </div>
          </div>
        </section>

        <section id="guides" className="bg-background py-16 md:py-20">
          <div className="mx-auto w-[min(1180px,calc(100%-40px))]">
            <SectionHeading eyebrow={copy.notes} title={copy.noteTitle} description={copy.noteText} />
            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
              {careerNotes.map((note) => <Card key={note.query} className="group overflow-hidden border-border shadow-none transition-shadow hover:shadow-md">
                <div className="relative h-[220px] overflow-hidden bg-border"><Image unoptimized src={`https://images.unsplash.com/${note.image}?auto=format&fit=crop&w=780&q=85`} alt="" fill sizes="(max-width: 768px) 100vw, 380px" className="object-cover transition-transform duration-300 group-hover:scale-[1.02]" /></div>
                <CardContent className="p-5">
                  <Badge className="bg-muted text-foreground">{en ? 'Career guide' : 'Gợi ý nghề nghiệp'}</Badge>
                  <h3 className="mt-4 text-lg font-semibold leading-snug text-foreground">{en ? note.titleEn : note.titleVi}</h3>
                  <p className="mt-2 min-h-[48px] text-sm leading-6 text-muted-foreground">{en ? note.textEn : note.textVi}</p>
                  <Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary" href={note.query === 'jobs' ? '/jobs' : `/jobs?q=${note.query}`}>{copy.read}<ArrowRight size={15} /></Link>
                </CardContent>
              </Card>)}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-20">
          <div className="mx-auto grid grid-cols-1 w-[min(1120px,calc(100%-40px))] items-center gap-9 rounded-2xl bg-muted p-6 md:grid-cols-2 md:p-12">
            <div className="relative order-2 h-[270px] overflow-hidden rounded-xl bg-card md:order-1 md:h-[340px]">
              <Image unoptimized src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85" alt={en ? 'Candidate browsing opportunities on a device' : 'Ứng viên tìm kiếm cơ hội trên thiết bị cá nhân'} fill sizes="(max-width: 768px) 100vw, 520px" className="object-cover" />
            </div>
            <div className="order-1 md:order-2 md:pl-4">
              <p className="text-sm font-semibold text-primary">{en ? 'FLEXIBLE JOB SEARCH' : 'TÌM KIẾM LINH HOẠT'}</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight tracking-[-0.045em] text-foreground md:text-[40px]">{copy.deviceTitle}</h2>
              <p className="mt-4 leading-7 text-muted-foreground">{copy.deviceText}</p>
              <Link className={cn(buttonVariants({ className: 'mt-7' }))} href="/jobs">{copy.deviceCta}<ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>

        <section className="pb-16 md:pb-20">
          <div className="mx-auto flex w-[min(1180px,calc(100%-40px))] flex-col gap-7 overflow-hidden rounded-xl bg-muted px-7 py-9 md:flex-row md:items-center md:justify-between md:px-14 md:py-12">
            <div className="max-w-[690px]"><p className="text-sm font-semibold text-primary">{copy.recruiterEyebrow}</p><h2 className="mt-3 text-2xl font-bold tracking-[-0.035em] text-foreground md:text-3xl">{copy.recruiterTitle}</h2><p className="mt-3 max-w-[610px] leading-6 text-muted-foreground">{copy.recruiterText}</p></div>
            <Link className={cn(buttonVariants({ size: 'lg' }), 'shrink-0')} href="/dashboard?tab=jobs&create=job"><BriefcaseBusiness size={18} />{copy.postJob}</Link>
          </div>
        </section>
      </main>

    </div>
  );
}

function SectionHeading({ id, eyebrow, title, description, action, href = '/jobs' }: { id?: string; eyebrow: string; title: string; description?: string; action?: string; href?: string }) {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div><p className="text-xs font-bold tracking-[.08em] text-primary">{eyebrow}</p><h2 id={id} className="mt-2 text-2xl font-bold tracking-[-0.04em] text-foreground md:text-[32px]">{title}</h2>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}</div>
    {action && <Link className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary hover:text-primary" href={href}>{action}<ArrowUpRight size={16} /></Link>}
  </div>;
}

function JobCard({ job, en }: { job: Job; en: boolean }) {
  const company = job.client?.companyName ?? (en ? 'Employer' : 'Doanh nghiệp');
  const location = job.location ?? (job.isRemote ? (en ? 'Remote' : 'Từ xa') : (en ? 'Vietnam' : 'Việt Nam'));
  const type = job.category === 'FREELANCE' ? 'Freelance' : job.employmentType?.replaceAll('_', ' ').toLowerCase() ?? (en ? 'Employment' : 'Việc làm');
  const payValues = [job.salaryMin ?? job.budgetMin, job.salaryMax ?? job.budgetMax].filter((value) => value !== undefined && value !== null && value !== '');
  const pay = payValues.length ? payValues.map((value) => formatMoney(value, job.currency || 'VND')).join(' – ') : (en ? 'Compensation not listed' : 'Thỏa thuận');

  return <Card className="group transition-colors hover:border-primary/30">
    <Link href={`/jobs/${job.id}`} className="block p-5 md:p-6">
      <div className="flex items-start gap-4">
        <JobVisual
          jobId={job.id}
          companyName={job.organization?.name ?? company}
          title={job.title}
          className="size-12 rounded-lg"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3"><strong className="line-clamp-2 text-base font-semibold leading-6 text-foreground group-hover:text-primary md:text-lg">{job.title}</strong><ArrowUpRight size={17} className="mt-1 shrink-0 text-muted-foreground group-hover:text-primary" /></span>
          <span className="mt-1 block text-sm text-muted-foreground">{company}</span>
          <span className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><MapPin size={14} />{location}</span>{job.createdAt && <span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{new Date(job.createdAt).toLocaleDateString(en ? 'en-US' : 'vi-VN')}</span>}<span className="inline-flex items-center gap-1.5"><Wallet size={14} />{pay}</span></span>
          <span className="mt-4 flex flex-wrap gap-2"><Badge>{type}</Badge>{job.isRemote && <Badge className="bg-secondary text-secondary-foreground">{en ? 'Remote' : 'Từ xa'}</Badge>}</span>
        </span>
      </div>
    </Link>
  </Card>;
}

function Metric({ value, label }: { value: string; label: string }) {
  return <div><strong className="block text-3xl font-bold tracking-[-0.045em] text-foreground md:text-4xl">{value}</strong><span className="mt-2 block max-w-[180px] text-sm leading-5 text-muted-foreground">{label}</span></div>;
}
