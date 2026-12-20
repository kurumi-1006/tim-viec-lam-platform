import { cn } from '@/lib/utils';

type BrandLogoProps = {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
};

export function BrandLogo({ className, markClassName, wordmarkClassName }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        aria-hidden="true"
        className={cn(markClassName ?? 'size-10', 'shrink-0')}
        viewBox="0 0 48 48"
        fill="none"
      >
        <rect width="48" height="48" rx="14" className="fill-primary" />
        <circle
          cx="20.5"
          cy="20.5"
          r="9.5"
          className="stroke-primary-foreground"
          strokeWidth="4"
        />
        <path
          d="m27.5 27.5 9 9"
          className="stroke-primary-foreground"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <span className={cn('whitespace-nowrap text-[21px] font-bold tracking-[-0.045em] text-foreground', wordmarkClassName)}>
        Tìm Việc <span className="text-primary">Làm</span>
      </span>
    </span>
  );
}
