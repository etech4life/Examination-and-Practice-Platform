import { useEffect, useRef, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, X, type LucideIcon } from 'lucide-react';

// Shared building blocks for the staff console, so every panel has the same
// cards, notices, empty states, form fields and dialogs.

export const inputClass =
  'w-full px-3.5 py-2.5 rounded-lg border-[1.5px] border-[#E2E5EA] bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-ur-primary focus:shadow-[0_0_0_3px_#23a8de24] disabled:bg-slate-100 disabled:text-slate-500 transition-[border-color,box-shadow]';

export const primaryButton =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-ur-primary hover:bg-ur-primary-hover hover:shadow-[0_4px_12px_#23a8de40] disabled:bg-slate-300 disabled:shadow-none disabled:cursor-not-allowed text-white text-[13px] font-semibold transition-all cursor-pointer';

export const secondaryButton =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border-[1.5px] border-slate-200 bg-white hover:border-ur-primary hover:text-ur-ink disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-[13px] font-semibold transition-colors cursor-pointer';

export const dangerButton =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white text-[13px] font-semibold transition-colors cursor-pointer';

export function Card({
  title,
  subtitle,
  icon: Icon,
  actions,
  children,
  className = '',
  bodyClassName = 'p-5 sm:p-6',
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] ${className}`}>
      {(title || actions) && (
        <header className="px-5 sm:px-6 py-4 border-b border-ur-border flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && <Icon className="w-5 h-5 text-ur-ink shrink-0" strokeWidth={1.8} />}
            <div className="min-w-0">
              {title && <h3 className="text-[15px] font-bold text-ur-primary-dark truncate">{title}</h3>}
              {subtitle && <p className="text-xs text-ur-muted truncate">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Notice({
  tone = 'info',
  children,
  onRetry,
  onDismiss,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  children: ReactNode;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  const styles = {
    info: 'bg-ur-primary-soft border-ur-primary/25 border-l-ur-primary text-ur-primary-dark',
    success: 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 border-l-amber-500 text-amber-900',
    error: 'bg-red-50 border-red-200 border-l-red-600 text-red-800',
  }[tone];
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 border border-l-4 rounded-lg px-4 py-3 text-[13px] ${styles}`}>
      <Icon className="w-4 h-4 shrink-0 mt-px" />
      <div className="flex-1 min-w-0 leading-relaxed">{children}</div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 inline-flex items-center gap-1 font-bold underline-offset-2 hover:underline cursor-pointer">
          <RefreshCw className="w-3 h-3" /> Retry
        </button>
      )}
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500" role="status">
      <span className="w-4 h-4 border-2 border-slate-300 border-t-ur-primary-dark rounded-full animate-spin" />
      {label}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <Icon className="w-9 h-9 text-slate-300 mb-3" strokeWidth={1.5} />
      <p className="text-sm font-bold text-slate-800">{title}</p>
      {children && <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Badge({
  tone = 'slate',
  children,
}: {
  tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'violet';
  children: ReactNode;
}) {
  const styles = {
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-ur-primary-soft text-ur-ink border-ur-primary/25',
    violet: 'bg-violet-50 text-violet-700 border-violet-200',
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-[0.06em] whitespace-nowrap ${styles}`}>
      {children}
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-xs font-bold text-slate-700">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-semibold text-red-600">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-bold text-slate-800">{label}</p>
        {description && <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-10 h-[22px] rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
          checked ? 'bg-ur-primary' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-[3px] left-[3px] w-4 h-4 bg-white rounded-full shadow transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }[size];
  return (
    <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-6 bg-slate-900/50 overflow-y-auto" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        className={`w-full ${width} bg-white rounded-2xl shadow-[0_20px_40px_-12px_#14285140] my-auto overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-ur-border flex items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-ur-primary-dark">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-3.5 border-t border-ur-border bg-ur-bg flex justify-end gap-2 flex-wrap">{footer}</div>}
      </div>
    </div>
  );
}

export function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'text-ur-ink',
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: string;
}) {
  const iconColor = tone.split(' ').filter((c) => !c.startsWith('bg-')).join(' ');
  return (
    <div className="bg-white border border-ur-border rounded-2xl p-5 shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] transition-shadow hover:shadow-[0_10px_25px_-5px_#00000014,0_8px_10px_-6px_#0000000a]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-ur-muted truncate">{label}</p>
        <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} strokeWidth={1.8} aria-hidden="true" />
      </div>
      <p className="mt-2 text-3xl font-extrabold tracking-[-0.03em] text-ur-primary-dark leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-2 text-xs text-ur-muted truncate">{sub}</p>}
    </div>
  );
}

export function ScoreBar({ value, passMark = 50 }: { value: number; passMark?: number }) {
  const color = value >= 70 ? 'bg-ur-accent' : value >= passMark ? 'bg-ur-primary' : 'bg-ur-warning';
  return (
    <div className="relative h-2 w-full bg-slate-100 rounded-full overflow-hidden">
      {value > 0 && <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, value)}%` }} />}
      <span className="absolute top-0 bottom-0 w-px bg-slate-400/70" style={{ left: `${passMark}%` }} aria-hidden="true" />
    </div>
  );
}
