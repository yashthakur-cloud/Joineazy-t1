import { useEffect } from 'react';
import { CheckCircle2, Clock3, ExternalLink, FileText, Info, Moon, Sun, X } from 'lucide-react';
import { useTheme } from './ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { dark, toggleTheme } = useTheme();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return <button
    type="button"
    aria-label={label}
    aria-pressed={dark}
    title={label}
    onClick={toggleTheme}
    className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-teal-700/20 ${className}`}
  >
    {dark ? <Sun size={16} /> : <Moon size={16} />}
  </button>;
}

export function PageHeader({ title, subtitle, action }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div><h1 className="text-lg font-semibold tracking-tight text-gray-900">{title}</h1>{subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}</div>
    {action}
  </div>;
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = variant === 'primary' ? 'bg-teal-700 text-white hover:bg-teal-800 focus:ring-teal-700/20'
    : variant === 'danger' ? 'border border-rose-200 text-rose-700 hover:bg-rose-50 focus:ring-rose-200'
      : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:ring-gray-200';
  return <button className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`} {...props}>{children}</button>;
}

export function StatusPill({ status }) {
  const normalized = String(status || 'pending').toLowerCase().replaceAll(' ', '_');
  const confirmed = ['confirmed', 'completed'].includes(normalized);
  const overdue = normalized === 'overdue';
  const label = normalized === 'in_progress' ? 'In Progress' : normalized.charAt(0).toUpperCase() + normalized.slice(1);
  const style = confirmed ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : overdue ? 'bg-rose-50 text-rose-700 border-rose-200'
      : normalized === 'group' ? 'bg-gray-50 text-gray-700 border-gray-200' : 'bg-amber-50 text-amber-700 border-amber-200';
  const dot = confirmed ? 'bg-emerald-500' : overdue ? 'bg-rose-500' : normalized === 'group' ? 'bg-gray-400' : 'bg-amber-500';
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</span>;
}

export function ProgressBar({ value = 0, label, className = '' }) {
  const percentage = Math.min(100, Math.max(0, Number(value) || 0));
  return <div className={`flex min-w-[140px] items-center gap-3 ${className}`}>
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-teal-700 transition-all duration-300" style={{ width: `${percentage}%` }} /></div>
    <span className="w-16 shrink-0 text-right text-xs font-medium tabular-nums text-gray-600">{label || `${Math.round(percentage)}%`}</span>
  </div>;
}

export function EmptyState({ title, description, action }) {
  return <div className="flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center">
    <FileText className="mb-3 h-5 w-5 text-gray-400" /><h3 className="text-sm font-semibold text-gray-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-gray-500">{description}</p>{action && <div className="mt-4">{action}</div>}
  </div>;
}

export function Skeleton({ rows = 4 }) {
  return <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-5">{Array.from({ length: rows }, (_, i) => <div key={i} className="animate-pulse rounded bg-gray-100" style={{ height: i ? 22 : 36, width: i === 1 ? '68%' : '100%' }} />)}</div>;
}

export function Modal({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/30 px-4 py-8" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className="max-h-full w-full max-w-lg overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4"><h2 className="text-sm font-semibold text-gray-900">{title}</h2><button className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="Close dialog" onClick={onClose}><X size={17} /></button></header>
      <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
      {footer && <footer className="flex items-center justify-end gap-2 border-t border-gray-200 bg-gray-50/50 px-6 py-4">{footer}</footer>}
    </section>
  </div>;
}

export function Drawer({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="fixed inset-0 z-50 bg-gray-900/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <aside role="dialog" aria-modal="true" aria-label={title} className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-gray-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4"><h2 className="text-sm font-semibold text-gray-900">{title}</h2><button className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="Close drawer" onClick={onClose}><X size={17} /></button></header>
      <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {footer && <footer className="flex items-center justify-end gap-2 border-t border-gray-200 bg-gray-50/50 px-6 py-4">{footer}</footer>}
    </aside>
  </div>;
}

export function ExternalButton({ href, children = 'Open OneDrive' }) {
  return <a href={href} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-gray-300 px-3 text-xs font-medium text-gray-700 hover:bg-gray-50">
    {children}<ExternalLink size={13} />
  </a>;
}

export function Kpi({ label, value, detail, icon: Icon }) {
  return <div className="flex min-h-24 flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
    <div className="flex items-center justify-between text-xs font-medium text-gray-500">{label}{Icon && <Icon size={15} />}</div>
    <div className="mt-3 text-2xl font-semibold tabular-nums text-gray-900">{value ?? '—'}</div>
    {detail && <div className="mt-1 text-xs text-gray-500">{detail}</div>}
  </div>;
}

export function DateLabel({ value, className = '' }) {
  if (!value) return <span className={`text-xs text-gray-500 ${className}`}>—</span>;
  const date = new Date(value);
  return <span className={`tabular-nums ${className}`}>{date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>;
}

export function SubmissionHint({ confirmed, confirmedAt }) {
  return confirmed
    ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 size={14} />{confirmedAt ? `Confirmed ${new Date(confirmedAt).toLocaleString()}` : 'Confirmed'}</span>
    : <span className="inline-flex items-center gap-1 text-xs text-gray-500"><Clock3 size={14} />Awaiting confirmation</span>;
}

export function ErrorBanner({ children }) {
  if (!children) return null;
  return <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><Info size={16} className="mt-0.5 shrink-0" />{children}</div>;
}
