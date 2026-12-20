'use client';

import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ShareNetwork = 'facebook' | 'twitter' | 'linkedin';

const shareNetworks: { id: ShareNetwork; label: string }[] = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'twitter', label: 'Twitter' },
  { id: 'linkedin', label: 'LinkedIn' },
];

const socialClass: Record<ShareNetwork, string> = {
  facebook: 'bg-social-facebook hover:bg-social-facebook/90',
  twitter: 'bg-social-twitter hover:bg-social-twitter/90',
  linkedin: 'bg-social-linkedin hover:bg-social-linkedin/90',
};

export function JobShareActions() {
  const t = useTranslations('jobs');

  function share(network: ShareNetwork) {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`${t('shareText')} — ${document.title}`);
    const shareUrl = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    }[network];

    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label={t('shareJob')}>
      {shareNetworks.map((network) => (
        <button
          key={network.id}
          type="button"
          onClick={() => share(network.id)}
          aria-label={`${t('shareJob')} ${network.label}`}
          className={cn(
            buttonVariants({ size: 'lg' }),
            socialClass[network.id],
            'min-w-[122px] shrink-0 gap-2.5 whitespace-nowrap rounded-md !text-white',
          )}
        >
          <BrandIcon network={network.id} />
          <span>{network.label}</span>
        </button>
      ))}
    </div>
  );
}

function BrandIcon({ network }: { network: ShareNetwork }) {
  const paths: Record<ShareNetwork, string> = {
    facebook:
      'M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.02 1.792-4.69 4.533-4.69 1.312 0 2.686.235 2.686.235v2.953h-1.513c-1.491 0-1.956.928-1.956 1.88v2.282h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z',
    twitter:
      'M23.953 4.57a10 10 0 0 1-2.825.775 4.932 4.932 0 0 0 2.163-2.723 9.99 9.99 0 0 1-3.127 1.195 4.92 4.92 0 0 0-8.384 4.482A13.98 13.98 0 0 1 1.63 3.153a4.822 4.822 0 0 0-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 0 1-2.228-.616v.06c0 2.386 1.697 4.374 3.946 4.827a4.936 4.936 0 0 1-2.212.085c.623 1.946 2.433 3.363 4.58 3.403A9.886 9.886 0 0 1 0 19.54a13.936 13.936 0 0 0 7.548 2.213c9.057 0 14.01-7.503 14.01-14.01 0-.213-.005-.425-.014-.636A10.012 10.012 0 0 0 24 4.59z',
    linkedin:
      'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.447-2.136 2.94v5.666H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z',
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current" focusable="false">
      <path d={paths[network]} />
    </svg>
  );
}
