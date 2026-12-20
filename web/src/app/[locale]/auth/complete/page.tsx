import { AuthCompletion } from '@/components/auth-completion';

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function AuthCompletePage({ searchParams }: PageProps) {
  const query = await searchParams;
  const nextPath = Array.isArray(query.next) ? query.next[0] : query.next;
  return <AuthCompletion nextPath={nextPath} />;
}
