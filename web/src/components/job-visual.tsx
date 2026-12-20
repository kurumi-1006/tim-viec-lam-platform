import {
  BriefcaseBusiness,
  ChartNoAxesColumnIncreasing,
  Code2,
  Compass,
  GraduationCap,
  Headset,
  Leaf,
  Megaphone,
  PackageCheck,
  Palette,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type JobVisualProps = {
  jobId: string;
  companyName: string;
  title: string;
  className?: string;
};

const palettes = [
  { background: '#e7f4ee', primary: '#087c5c', accent: '#b9e0ce', detail: '#e8bb5c' },
  { background: '#eaf0fb', primary: '#355eaa', accent: '#c8d7f4', detail: '#e2a84b' },
  { background: '#fbefe5', primary: '#a45a2a', accent: '#f0d2b6', detail: '#16876a' },
  { background: '#f2edf9', primary: '#7352a4', accent: '#ddd0ef', detail: '#e2a84b' },
  { background: '#e9f3f5', primary: '#28758a', accent: '#c6e1e6', detail: '#0b8967' },
  { background: '#f7f0e6', primary: '#8a652c', accent: '#ebd9b8', detail: '#1a8a68' },
];

const symbols: LucideIcon[] = [
  Code2,
  ChartNoAxesColumnIncreasing,
  BriefcaseBusiness,
  Compass,
  GraduationCap,
  Headset,
  Leaf,
  Megaphone,
  PackageCheck,
  Palette,
  ShieldCheck,
];

function hashId(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function initials(title: string) {
  return title
    .split(/[\s–—/-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toLocaleUpperCase('vi');
}

/** Tạo logo minh họa ổn định theo mã tin để mỗi cơ hội có hình nhận diện riêng. */
export function JobVisual({ jobId, companyName, title, className }: JobVisualProps) {
  const seed = hashId(jobId);
  const palette = palettes[seed % palettes.length];
  const Symbol = symbols[(seed >>> 5) % symbols.length];
  const circleX = 15 + ((seed >>> 9) % 68);
  const circleY = 14 + ((seed >>> 15) % 70);
  const tilt = (seed % 13) - 6;

  return (
    <div
      role="img"
      aria-label={`${title} — ${companyName}`}
      className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-border', className)}
      style={{ backgroundColor: palette.background }}
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <circle cx={circleX} cy={circleY} r={13 + (seed % 9)} fill={palette.accent} opacity=".66" />
        <path
          d={`M${8 + ((seed >>> 3) % 20)} ${86 - ((seed >>> 7) % 12)} Q50 ${66 + ((seed >>> 11) % 18)} ${92 - ((seed >>> 17) % 18)} ${90 - ((seed >>> 21) % 15)}`}
          fill="none"
          stroke={palette.primary}
          strokeLinecap="round"
          strokeOpacity=".22"
          strokeWidth="2"
        />
        <circle cx={84 - ((seed >>> 23) % 16)} cy={17 + ((seed >>> 26) % 14)} r="3" fill={palette.detail} />
      </svg>
      <div className="relative grid size-[68%] place-items-center rounded-[28%] bg-white/85 shadow-sm ring-1 ring-black/5">
        <Symbol aria-hidden="true" size="44%" strokeWidth={1.9} color={palette.primary} />
      </div>
      <span
        aria-hidden="true"
        className="absolute bottom-[5%] right-[7%] rounded-sm bg-white/90 px-1 py-0.5 text-[0.45rem] font-bold leading-none tracking-wide"
        style={{ color: palette.primary }}
      >
        {initials(title)}
      </span>
    </div>
  );
}
