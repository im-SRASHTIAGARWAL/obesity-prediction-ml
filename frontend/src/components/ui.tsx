import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, HelpCircle, Info, X } from 'lucide-react';

export function Card({
  children,
  className = '',
  title,
  subtitle,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className={`bg-white border border-slate-200 rounded-xl shadow-sm p-5 sm:p-6 ${className}`}>
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
          <div>
            {title && <h3 className="text-base font-semibold text-slate-900">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: ReactNode;
  variant?: 'neutral' | 'teal' | 'amber' | 'rose' | 'emerald' | 'navy';
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
    teal: 'bg-teal-50 text-teal-800 border-teal-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-800 border-rose-200',
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    navy: 'bg-slate-900 text-white border-slate-900',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60'
      : variant === 'secondary'
      ? 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 disabled:opacity-60'
      : 'bg-transparent hover:bg-slate-100 text-slate-700';

  const sizeStyles =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs'
      : size === 'lg'
      ? 'px-5 py-3 text-sm'
      : 'px-4 py-2.5 text-sm';

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${sizeStyles} ${styles} ${className}`}
    >
      {loading ? 'Processing…' : children}
    </button>
  );
}

export function Tooltip({ text, label }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center ml-1.5 align-middle">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        aria-label={label || 'Feature information'}
        className="text-slate-400 hover:text-teal-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2.5 rounded-lg bg-slate-900 text-white text-xs leading-relaxed shadow-lg z-50"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export function AlertBanner({
  variant = 'info',
  title,
  children,
}: {
  variant?: 'info' | 'warning' | 'error';
  title?: string;
  children: ReactNode;
}) {
  const styles =
    variant === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : variant === 'warning'
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : 'bg-slate-100 border-slate-200 text-slate-800';
  const Icon = variant === 'error' || variant === 'warning' ? AlertCircle : Info;

  return (
    <div role={variant === 'error' ? 'alert' : 'note'} className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${styles}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5 opacity-80" />
      <div>
        {title && <div className="font-bold mb-0.5">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({
  lines,
  rows,
}: {
  lines?: number;
  rows?: number;
}) {
  const count = rows ?? lines ?? 3;
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="h-4 bg-slate-200 rounded w-full" />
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
    <Card className="text-center py-10 space-y-3">
      {icon && (
        <div className="mx-auto w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-600 max-w-md mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
