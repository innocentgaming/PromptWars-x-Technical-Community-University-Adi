import { useId } from 'react';
import { cn } from '../lib/utils';

export type LogoVariant = 'horizontal' | 'symbol' | 'compact';
export type LogoTone = 'light' | 'dark' | 'mono';

/**
 * MediStock AI — Concept B: "Intelligent Flow"
 * Flowing ribbon-like M monogram with subtle supply-chain orbit,
 * three upper-right AI geometric pixels, and minimal lower capsule detail.
 */
export function MediStockLogo({
  variant = 'horizontal',
  tone = 'light',
  showTagline = false,
  className,
}: {
  variant?: LogoVariant;
  tone?: LogoTone;
  showTagline?: boolean;
  className?: string;
}) {
  const gradId = useId();
  const isMono = tone === 'mono';
  const isDark = tone === 'dark';

  const symbolSize =
    variant === 'symbol' ? 'h-10 w-10' : variant === 'compact' ? 'h-8 w-8' : 'h-9 w-9';

  const mainStroke = isMono ? 'currentColor' : `url(#${gradId})`;
  const orbitStroke = isMono ? 'currentColor' : isDark ? '#9EE8DC' : '#16B8A6';
  const aiPixelFill = isMono ? 'currentColor' : '#16B8A6';
  const capsuleStroke = isMono ? 'currentColor' : isDark ? '#9EE8DC' : '#087F75';

  const symbol = (
    <svg viewBox="0 0 48 48" fill="none" className={cn(symbolSize, 'shrink-0')} aria-hidden="true">
      {!isMono && (
        <defs>
          <linearGradient id={gradId} x1="8" y1="38" x2="40" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? '#16B8A6' : '#073B3A'} />
            <stop offset="55%" stopColor={isDark ? '#5EEAD4' : '#087F75'} />
            <stop offset="100%" stopColor="#16B8A6" />
          </linearGradient>
        </defs>
      )}

      {/* Subtle orbital supply-chain flow arc */}
      <path
        d="M8 29.5C5.5 20.5 11.2 10.5 21 8.5C26.4 7.4 31.8 8.8 35.8 12"
        stroke={orbitStroke}
        strokeOpacity={isMono ? 0.55 : 0.45}
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Flowing ribbon-like uppercase M (unmistakable standalone silhouette) */}
      <path
        d="M11 36V16.2C11 13.8 13.9 12.6 15.6 14.3L24 22.8L32.4 14.3C34.1 12.6 37 13.8 37 16.2V36"
        stroke={mainStroke}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Three upper-right geometric AI connectivity pixels */}
      <rect x="35.5" y="7.5" width="3.2" height="3.2" rx="0.8" fill={aiPixelFill} />
      <rect x="40" y="10.2" width="2.5" height="2.5" rx="0.6" fill={aiPixelFill} fillOpacity={0.8} />
      <rect x="36.2" y="12" width="2.2" height="2.2" rx="0.5" fill={aiPixelFill} fillOpacity={0.65} />

      {/* Minimal lower capsule detail representing healthcare continuity */}
      <rect
        x="19.5"
        y="33.2"
        width="9"
        height="4.4"
        rx="2.2"
        stroke={capsuleStroke}
        strokeWidth="1.5"
        fill={isMono ? 'none' : isDark ? 'rgba(22,184,166,0.16)' : '#E8F7F4'}
      />
      <line x1="24" y1="33.4" x2="24" y2="37.4" stroke={capsuleStroke} strokeWidth="1.3" />
    </svg>
  );

  if (variant === 'symbol') {
    return <span className={cn('inline-flex items-center justify-center', className)}>{symbol}</span>;
  }

  const displayTagline = showTagline || variant === 'horizontal';

  return (
    <span className={cn('inline-flex items-center gap-2 min-w-0 max-w-full', className)}>
      {symbol}
      <span className="min-w-0 flex flex-col justify-center text-left">
        <span className="flex items-baseline gap-1 text-[15px] leading-tight font-bold tracking-tight">
          <span className={cn(isMono ? 'text-current' : isDark ? 'text-white' : 'text-[#172B3A]')}>
            MediStock
          </span>
          <span className={cn('font-extrabold', isMono ? 'text-current' : isDark ? 'text-[#16B8A6]' : 'text-[#087F75]')}>
            AI
          </span>
        </span>
        {displayTagline && (
          <span
            className={cn(
              'mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[8.5px] leading-tight font-semibold uppercase tracking-[0.06em] whitespace-nowrap',
              isMono ? 'text-current opacity-75' : isDark ? 'text-[#9EE8DC]/90' : 'text-[#64748B]'
            )}
          >
            <span>PREDICT</span>
            <span className={cn(isMono ? 'text-current' : 'text-[#16B8A6]')} aria-hidden="true">•</span>
            <span>PREVENT</span>
            <span className={cn(isMono ? 'text-current' : 'text-[#16B8A6]')} aria-hidden="true">•</span>
            <span>REDISTRIBUTE</span>
          </span>
        )}
      </span>
    </span>
  );
}
