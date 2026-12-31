import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--saffron)] text-white hover:bg-[#c94e03] shadow-sm disabled:opacity-60',
  secondary:
    'bg-white text-[var(--indigo-soft)] border border-[var(--brass)]/45 hover:border-[var(--saffron)] hover:text-[var(--saffron)] disabled:opacity-60',
  tertiary: 'bg-transparent text-[var(--indigo-soft)] hover:bg-[var(--khadi-deep)] disabled:opacity-60',
  destructive: 'bg-[#b81443] text-white hover:bg-[#991038] shadow-sm disabled:opacity-60',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3.5 py-1.5 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[48px] px-7 py-3 text-base',
};

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    />
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full min-h-[44px] rounded-xl border border-[var(--brass)]/35 bg-white px-4 py-2.5 text-sm text-[var(--indigo-soft)] placeholder:text-[var(--muted)]/75 focus:border-[var(--saffron)] focus:outline-none ${className}`}
      {...rest}
    />
  );
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full min-h-[44px] rounded-xl border border-[var(--brass)]/35 bg-white px-3.5 py-2.5 text-sm text-[var(--indigo-soft)] focus:border-[var(--saffron)] focus:outline-none ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'brand';
const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--khadi-deep)] text-[var(--indigo-soft)]',
  success: 'bg-emerald-100 text-emerald-900',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-900',
  brand: 'bg-[#0F1020] text-[#F4D06F]',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-[var(--brass)]/25 bg-white p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--saffron)]">{eyebrow}</p>
        )}
        <h1 className="mt-1 font-serif-editorial text-3xl sm:text-4xl font-bold text-[var(--indigo-soft)]">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label = 'Section tabs',
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  label?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto rounded-full bg-[var(--khadi-deep)] p-1"
    >
      {items.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`min-h-[38px] whitespace-nowrap rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition ${
              active ? 'bg-[#171933] text-[#F4D06F] shadow-sm' : 'text-[var(--indigo-soft)]/75 hover:text-[var(--indigo-soft)]'
            }`}
          >
            {item.label}
            {typeof item.count === 'number' && (
              <span className="ml-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-[var(--brass)]/20 bg-white overflow-hidden animate-pulse" aria-hidden="true">
      <div className="h-48 bg-[var(--khadi-deep)]" />
      <div className="p-5 space-y-3">
        <div className="h-3.5 w-1/3 rounded bg-[var(--khadi-deep)]" />
        <div className="h-5 w-4/5 rounded bg-[var(--khadi-deep)]" />
        <div className="h-3.5 w-full rounded bg-[var(--khadi-deep)]" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--brass)]/45 bg-[var(--ivory)] px-6 py-12 text-center">
      {icon && <div className="mx-auto mb-3 flex justify-center text-[var(--brass)]">{icon}</div>}
      <h3 className="font-serif-editorial text-xl font-bold text-[var(--indigo-soft)]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center text-red-900">
      <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
      <h3 className="mt-2 font-serif-editorial text-lg font-bold">Could not load data</h3>
      <p className="mt-1 text-sm text-red-800/85">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      )}
    </div>
  );
}
