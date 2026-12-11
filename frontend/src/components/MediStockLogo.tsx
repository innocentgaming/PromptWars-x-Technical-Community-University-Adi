import { cn } from '../lib/utils';

export type LogoVariant = 'horizontal' | 'symbol' | 'compact';
export type LogoTone = 'light' | 'dark' | 'mono';

/**
 * MediStock AI geometric M-monogram:
 * Three connected facility/intelligence nodes linked by a continuous supply-chain path.
 */
export function MediStockLogo({
  variant = 'horizontal',
  tone = 'light',
  className,
}: {
  variant?: LogoVariant;
  tone?: LogoTone;
  className?: string;
}) {
  const isMono = tone === 'mono';
  const isDark = tone === 'dark';

  const containerFill = isMono ? 'transparent' : isDark ? '#087F75' : '#073B3A';
  const containerStroke = isMono ? 'currentColor' : isDark ? 'rgba(255,255,255,0.22)' : 'none';
  const pathStroke = isMono ? 'currentColor' : '#FFFFFF';
  const facilityNodeFill = isMono ? 'currentColor' : '#16B8A6';
  const aiNodeFill = isMono ? 'currentColor' : '#8065D5';

  const symbolSize = variant === 'compact' ? 'h-8 w-8' : 'h-9 w-9';

  const symbol = (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={cn(symbolSize, 'shrink-0')}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        fill={containerFill}
        stroke={containerStroke}
        strokeWidth={isMono || isDark ? 1.5 : 0}
      />
      <path
        d="M9.5 28.5V13.5L20 22.5L30.5 13.5V28.5"
        stroke={pathStroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="13.5" r="2.4" fill={facilityNodeFill} />
      <circle cx="20" cy="22.5" r="2.4" fill={aiNodeFill} />
      <circle cx="30.5" cy="13.5" r="2.4" fill={facilityNodeFill} />
    </svg>
  );

  if (variant === 'symbol' || variant === 'compact') {
    return <span className={cn('inline-flex items-center justify-center', className)}>{symbol}</span>;
  }

  return (
    <span className={cn('inline-flex items-center gap-2.5 min-w-0', className)}>
      {symbol}
      <span className="min-w-0 text-left">
        <span
          className={cn(
            'block text-sm font-bold tracking-tight truncate',
            isMono ? 'text-current' : isDark ? 'text-white' : 'text-[#172B3A]'
          )}
        >
          MediStock AI
        </span>
        <span
          className={cn(
            'block text-[10px] font-semibold uppercase tracking-wider truncate',
            isMono ? 'text-current opacity-75' : isDark ? 'text-[#9EE8DC]' : 'text-[#087F75]'
          )}
        >
          Supply Intelligence
        </span>
      </span>
    </span>
  );
}
