import React, { useEffect, useId, useRef } from 'react';
import { X, Search } from 'lucide-react';
import { cn } from '../lib/utils';

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E2EBF0] bg-white shadow-[0_1px_2px_rgba(23,43,58,0.04),0_4px_12px_rgba(7,59,58,0.03)] transition-shadow duration-200',
        className
      )}
    >
      {children}
    </div>
  );
}

const BADGE_VARIANTS: Record<string, string> = {
  Critical: 'bg-rose-50 text-rose-800 border-rose-200',
  Expired: 'bg-rose-50 text-rose-800 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  High: 'bg-amber-50 text-amber-900 border-amber-200',
  'Within 7 Days': 'bg-amber-50 text-amber-900 border-amber-200',
  Pending: 'bg-amber-50 text-amber-900 border-amber-200',
  Medium: 'bg-sky-50 text-sky-900 border-sky-200',
  'Within 30 Days': 'bg-sky-50 text-sky-900 border-sky-200',
  'Within 60 Days': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Healthy: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Ordered: 'bg-blue-50 text-blue-800 border-blue-200',
  'In Transit': 'bg-[#E8F7F4] text-[#073B3A] border-[#BCE6DD]',
  teal: 'bg-[#E8F7F4] text-[#073B3A] border-[#BCE6DD]',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-[#F0F4F8] text-[#435666] border-[#DCE5EC]',
};

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'teal';
  size?: 'sm' | 'md';
}) {
  const styles = {
    primary: 'bg-[#087F75] text-white hover:bg-[#075E59] shadow-xs',
    teal: 'bg-[#087F75] text-white hover:bg-[#075E59] shadow-xs',
    secondary: 'bg-[#E8F7F4] text-[#073B3A] hover:bg-[#D5EFE9]',
    outline: 'border border-[#DCE5EC] bg-white text-[#172B3A] hover:bg-[#F5F8FA]',
    ghost: 'text-[#526675] hover:bg-[#EEF3F7] hover:text-[#172B3A]',
    danger: 'bg-[#C93B3B] text-white hover:bg-[#AE2F2F] shadow-xs',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs min-h-[32px]',
    md: 'px-4 py-2 text-sm min-h-[38px]',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F75] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        styles[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'slate',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'slate' | 'blue' | 'teal' | 'rose' | 'amber' | 'emerald';
}) {
  const tones = {
    slate: 'bg-[#EEF4F2] text-[#172B2A]',
    blue: 'bg-blue-50 text-[#2E6EA6]',
    teal: 'bg-[#DDF5EE] text-[#075E59]',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  };
  return (
    <Card className="p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(8,127,117,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#526675] truncate">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#172B3A] tabular-nums">{value}</p>
          {subtext && <p className="mt-1 text-xs text-[#526675] truncate">{subtext}</p>}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tones[tone])} aria-hidden="true">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#172B3A] sm:text-2xl">{title}</h1>
        <p className="mt-0.5 text-sm text-[#526675]">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7B8E9B]" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full rounded-xl border border-[#DCE5EC] bg-white py-2 pl-9 pr-3 text-sm text-[#172B3A] placeholder:text-[#7B8E9B] transition-colors focus:border-[#087F75] focus:outline-none focus:ring-2 focus:ring-[#087F75]/20"
      />
    </div>
  );
}

export function StatusBanner({
  tone,
  message,
}: {
  tone: 'error' | 'success';
  message: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cn(
        'rounded-xl border px-4 py-2.5 text-xs font-medium',
        tone === 'error'
          ? 'border-rose-200 bg-rose-50 text-rose-800'
          : 'border-[#BCE6DD] bg-[#E8F7F4] text-[#073B3A]'
      )}
    >
      {message}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables = container.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={cn('w-full rounded-2xl border border-slate-200 bg-white shadow-xl focus:outline-none', maxWidth)}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="mt-0.5 text-xs text-slate-600">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
