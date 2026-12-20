'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  Bookmark,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  CirclePlus,
  FileText,
  GraduationCap,
  Laptop,
  LogOut,
  ListChecks,
  Menu,
  Search,
  Send,
  Sparkles,
  Upload,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BrandLogo } from '@/components/brand-logo';
import { useAuthDialog } from '@/components/auth-dialog-provider';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function SiteHeader({ home = false }: { home?: boolean }) {
  const t = useTranslations('nav');
  const locale = useLocale();
  const router = useRouter();
  const { openAuth } = useAuthDialog();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedInUser = session?.user;
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const displayName = signedInUser?.name?.trim()
    || signedInUser?.email?.split('@')[0]
    || t('account');
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  async function signOut() {
    await authClient.signOut().catch(() => undefined);
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setMenuOpen(false);
    router.refresh();
  }

  function switchLanguage() {
    const next = locale === 'en' ? 'vi' : 'en';
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
    const localizedPath = window.location.pathname.replace(/^\/(?:en|vi)(?=\/|$)/, '') || '/';
    const nextPath = next === 'en'
      ? `/en${localizedPath === '/' ? '' : localizedPath}`
      : localizedPath;
    router.push(`${nextPath}${window.location.search}`);
  }

  const menuGroups = [
    {
      label: t('jobs'),
      items: [
        { href: '/jobs', label: t('jobsAll'), icon: Search },
        { href: '/jobs?category=EMPLOYMENT', label: t('jobsEmployment'), icon: BriefcaseBusiness },
        { href: '/jobs?category=FREELANCE', label: t('jobsFreelance'), icon: Laptop },
        { href: '/jobs?employmentType=INTERNSHIP', label: t('jobsInternships'), icon: GraduationCap },
      ],
    },
    {
      label: t('employers'),
      items: [
        { href: '/dashboard?tab=jobs&create=job', label: t('employerPost'), icon: CirclePlus },
        { href: '/dashboard?tab=jobs', label: t('employerJobs'), icon: ListChecks },
        { href: '/dashboard?tab=company', label: t('employerProfile'), icon: Building2 },
        { href: '/dashboard?tab=hiring', label: t('employerCandidates'), icon: UsersRound },
      ],
    },
    {
      label: t('candidates'),
      items: [
        { href: '/dashboard?tab=profile', label: t('candidateProfile'), icon: UserRound },
        { href: '/dashboard?tab=applications', label: t('candidateApplications'), icon: Send },
        { href: '/dashboard?tab=saved', label: t('candidateSaved'), icon: Bookmark },
        { href: '/dashboard?tab=ai', label: t('candidateGrowth'), icon: Sparkles },
        { href: '/dashboard?tab=portfolio', label: t('candidatePortfolio'), icon: FileText },
      ],
    },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-card/95 backdrop-blur">
      <div className="mx-auto flex min-h-[76px] w-[min(1240px,calc(100%-40px))] items-center justify-between gap-6">
        <Link className="flex shrink-0 items-center" href="/" aria-label="Tìm Việc Làm home">
          <BrandLogo />
        </Link>

        <nav className={cn('absolute left-0 right-0 top-[75px] border-b border-border bg-card p-4 shadow-sm md:static md:flex md:items-center md:gap-8 md:border-0 md:bg-transparent md:p-0 md:shadow-none', !menuOpen && 'hidden md:flex', menuOpen && 'flex flex-col md:flex-row')} id="primary-navigation">
          {menuGroups.map((group) => {
            const isOpen = activeDropdown === group.label;

            return (
              <div
                key={group.label}
                className="group relative"
                onMouseEnter={() => setActiveDropdown(group.label)}
                onMouseLeave={() => setActiveDropdown(null)}
                onFocusCapture={() => setActiveDropdown(group.label)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setActiveDropdown(null);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setActiveDropdown(null);
                    event.currentTarget.querySelector('button')?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => {
                    if (window.matchMedia('(hover: none)').matches) {
                      setActiveDropdown(isOpen ? null : group.label);
                    }
                  }}
                  className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'group min-h-11 gap-1.5 px-2 text-sm font-medium' })}
                >
                  {group.label}
                  <ChevronDown aria-hidden="true" size={14} className="text-muted-foreground transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
                </button>
                <div
                  className={cn(
                    'absolute left-0 top-full z-[60] min-w-60 pt-2',
                    isOpen ? 'block' : 'hidden',
                  )}
                >
                  <div className="rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={(event) => {
                            if (item.href.startsWith('/dashboard') && !signedInUser) {
                              event.preventDefault();
                              openAuth(item.href);
                            }
                            setActiveDropdown(null);
                            setMenuOpen(false);
                          }}
                          className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
                        >
                          <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
          {sessionPending ? null : signedInUser ? (
            <>
              <Link
                className="flex min-h-11 items-center gap-2 text-sm font-medium text-foreground md:hidden"
                href="/dashboard"
                onClick={() => setMenuOpen(false)}
              >
                <Avatar className="size-7">
                  {signedInUser.image && <AvatarImage src={signedInUser.image} alt={displayName} />}
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
                {t('workspace')}
              </Link>
              <button
                type="button"
                className="flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground md:hidden"
                onClick={() => void signOut()}
              >
                <LogOut aria-hidden="true" className="size-4" />
                {t('logout')}
              </button>
            </>
          ) : (
            <button type="button" className="flex min-h-11 items-center text-sm font-medium text-foreground md:hidden" onClick={() => { setMenuOpen(false); openAuth(); }}>{t('login')}</button>
          )}
          <Button aria-label={locale === 'en' ? 'VI — Switch language to Vietnamese' : 'EN — Chuyển ngôn ngữ sang tiếng Anh'} className="md:hidden" variant="ghost" size="sm" onClick={switchLanguage}>{t('language')}</Button>
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {home && !sessionPending && !signedInUser && (
            <button
              className="mr-2 inline-flex min-h-10 cursor-pointer items-center gap-2 border-0 bg-transparent px-3 text-sm font-medium text-primary hover:text-primary"
              onClick={() => openAuth('/dashboard?tab=profile')}
              type="button"
            >
              <Upload size={16} />{t('uploadCv')}
            </button>
          )}
          <Button aria-label={locale === 'en' ? 'VI — Switch language to Vietnamese' : 'EN — Chuyển ngôn ngữ sang tiếng Anh'} variant="ghost" size="sm" className="text-muted-foreground" onClick={switchLanguage}>{t('language')}</Button>
          {sessionPending ? (
            <span aria-hidden="true" className="h-9 w-24 animate-pulse rounded-md bg-muted" />
          ) : signedInUser ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-label={t('account')} className="gap-2 pl-2" variant="outline" size="sm">
                  <Avatar className="size-7">
                    {signedInUser.image && <AvatarImage src={signedInUser.image} alt={displayName} />}
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-36 truncate lg:inline">{displayName}</span>
                  <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="flex min-w-0 flex-col gap-1 font-normal">
                  <span className="truncate font-medium text-foreground">{displayName}</span>
                  {signedInUser.email && <span className="truncate text-xs text-muted-foreground">{signedInUser.email}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard"><UserRound aria-hidden="true" />{t('workspace')}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOut()}>
                  <LogOut aria-hidden="true" />{t('logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button variant="outline" size="sm" onClick={() => openAuth()}>{t('login')}</Button>
          )}
          {home && !sessionPending && !signedInUser && (
            <button
              className={buttonVariants({ size: 'sm' })}
              onClick={() => openAuth('/dashboard?tab=jobs&create=job')}
              type="button"
            >
              {t('postJob')}
            </button>
          )}
        </div>

        <button type="button" className="grid size-10 place-items-center rounded-md text-foreground hover:bg-muted md:hidden" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
    </header>
  );
}
