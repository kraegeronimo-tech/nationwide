import { useEffect, useRef } from 'react';
import { bizMeta, statusMeta, CATEGORY_GROUPS, INCOME_GROUPS, incomeStatusMeta } from '../lib/constants';

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

const BTN = {
  primary: 'bg-ink text-white hover:bg-[#1c4851] border border-ink',
  secondary: 'bg-surface text-ink border border-line hover:border-muted',
  quiet: 'bg-transparent text-ink border border-transparent hover:bg-wash',
  danger: 'bg-overdue text-white border border-overdue hover:bg-[#a72c26]',
  dangerQuiet: 'bg-transparent text-overdue border border-transparent hover:bg-[#f7e4e2]',
  paid: 'bg-surface text-paid border border-[#bcd9c2] hover:bg-[#e9f4ec]',
};

export function Button({ variant = 'secondary', size = 'md', className, children, ...rest }) {
  const sizes = {
    sm: 'h-8 px-3 text-sm gap-1.5',
    md: 'h-10 px-4 text-sm gap-2',
    lg: 'h-12 px-5 text-base gap-2',
  };
  return (
    <button
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap',
        'motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        BTN[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function StatusBadge({ status, className }) {
  const s = statusMeta(status);
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap', className)}
      style={{ color: s.color }}
    >
      <span
        className={cx('inline-block size-2 rounded-full', status === 'paid' ? '' : 'ring-2 ring-offset-1')}
        style={{ background: s.color, '--tw-ring-color': `${s.color}33` }}
      />
      {s.label}
    </span>
  );
}

export function BizMark({ value, label = true, className }) {
  const b = bizMeta(value);
  return (
    <span className={cx('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <span className="inline-block h-3 w-1.5 rounded-[2px]" style={{ background: b.color }} />
      {label && <span>{b.label}</span>}
    </span>
  );
}

export function PageTitle({ title, sub, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-[2.25rem]">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, aside, children, className }) {
  return (
    <section className={cx('rounded-lg border border-line bg-surface', className)}>
      {(title || aside) && (
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
          {aside && <div className="text-sm text-muted">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-muted">{children}</p>}
    </div>
  );
}

export function Label({ htmlFor, children, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
      {hint && <span className="ml-1 font-normal text-muted">{hint}</span>}
    </label>
  );
}

const FIELD =
  'block w-full min-w-0 rounded-md border border-line bg-surface px-3 text-ink placeholder:text-[#8ea2a6] ' +
  'focus:border-resort focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-resort/30';

export function Input({ className, ...rest }) {
  return <input className={cx(FIELD, 'h-10', className)} {...rest} />;
}

export function Textarea({ className, ...rest }) {
  return <textarea className={cx(FIELD, 'py-2', className)} {...rest} />;
}

export function Select({ className, children, ...rest }) {
  return (
    <select
      className={cx(
        FIELD,
        'h-10 appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pr-8',
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235B7378' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...rest}
    >
      {children}
    </select>
  );
}

/** <option>s for a grouped category select. */
export function CategoryOptions() {
  return CATEGORY_GROUPS.map((g) => (
    <optgroup key={g.label} label={g.label}>
      {g.items.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </optgroup>
  ));
}

export function Spinner({ className = 'size-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={cx('motion-safe:animate-spin', className)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Simple modal confirm, used for deletes. */
export function Confirm({ open, title, children, confirmLabel = 'Delete', onConfirm, onCancel, busy }) {
  const ref = useRef(null);
  const cancelRef = useRef(onCancel);
  useEffect(() => {
    cancelRef.current = onCancel;
  });
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && cancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-4 sm:items-center" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-lg border border-line bg-surface p-6 shadow-[0_20px_40px_-20px_rgba(18,52,59,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="font-display text-xl font-semibold text-ink">
          {title}
        </h2>
        <div className="mt-2 text-muted">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={ref} onClick={onCancel} disabled={busy}>
            Keep it
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="size-4" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** <option>s for a grouped income category select. */
export function IncomeCategoryOptions() {
  return INCOME_GROUPS.map((g) => (
    <optgroup key={g.label} label={g.label}>
      {g.items.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </optgroup>
  ));
}

export function IncomeStatusBadge({ status, className }) {
  const s = incomeStatusMeta(status);
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap', className)}
      style={{ color: s.color }}
    >
      <span
        className={cx('inline-block size-2 rounded-full', status === 'invoiced' ? 'ring-2 ring-offset-1' : '')}
        style={{ background: s.color, '--tw-ring-color': `${s.color}33` }}
      />
      {s.label}
    </span>
  );
}

/** Money with a minus sign and red when below zero (used for profit). */
export function Profit({ value, className }) {
  const neg = value < -0.004;
  return (
    <span className={cx('tabular-nums', neg ? 'text-overdue' : 'text-moneyin', className)}>
      {neg ? '−' : ''}
      {new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(Math.abs(value))}
    </span>
  );
}
