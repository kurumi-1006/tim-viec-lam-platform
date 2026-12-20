import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { notFound } from 'next/navigation';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { AuthDialogProvider } from '@/components/auth-dialog-provider';
import { AiChatLauncher } from '@/components/ai-chat-launcher';
import { ToastProvider } from '@/components/toast-provider';
import { SiteFooter } from '@/components/site-footer';
import { DashboardAwareFooter } from '@/components/dashboard-aware-footer';
import '../globals.css';
import { absoluteLanguagePaths, getSiteUrl, localizedPath } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const en = locale === 'en';
  const siteUrl = getSiteUrl();
  return {
    ...(siteUrl ? {
      metadataBase: siteUrl,
      alternates: {
        canonical: new URL(localizedPath(locale, '/'), siteUrl),
        languages: absoluteLanguagePaths(siteUrl, '/'),
      },
    } : {}),
    title: {
      default: en ? 'Tìm Việc Làm — Find work and build skills' : 'Tìm Việc Làm — Việc làm và phát triển năng lực',
      template: '%s | Tìm Việc Làm',
    },
    description: en
      ? 'Explore jobs and freelance projects, build career skills, and connect with employers on Tìm Việc Làm.'
      : 'Tìm việc làm và dự án freelance, xây dựng kỹ năng nghề nghiệp và kết nối với nhà tuyển dụng trên Tìm Việc Làm.',
    icons: {
      icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
      shortcut: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();
  return (
    <html lang={locale} className="dark" data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ToastProvider locale={locale}>
            <AuthDialogProvider>
              {children}
              <AiChatLauncher locale={locale} />
              <DashboardAwareFooter>
                <SiteFooter locale={locale} />
              </DashboardAwareFooter>
            </AuthDialogProvider>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
