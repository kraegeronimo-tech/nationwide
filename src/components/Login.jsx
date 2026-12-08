import { useState } from 'react';
import { api } from '../lib/api';
import { BUSINESSES } from '../lib/constants';
import { Button, Input, Label, Spinner } from './ui';
import { IconLock } from './Icons';

export function Wordmark({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 32 32" className={compact ? 'size-8' : 'size-10'} aria-hidden="true">
        <path d="M8 3h21v26H8L2 16z" fill="#12343B" />
        <circle cx="8.5" cy="16" r="2.2" fill="#F2F5F4" />
        <rect x="14" y="9" width="11" height="3" rx="1" fill="#3F8F4E" />
        <rect x="14" y="14.5" width="11" height="3" rx="1" fill="#1F7A8C" />
        <rect x="14" y="20" width="11" height="3" rx="1" fill="#E0762B" />
      </svg>
      <div className="leading-tight">
        <div className="font-display text-lg font-bold text-ink">NPI Money In &amp; Out</div>
        <div className={compact ? 'hidden text-xs text-muted sm:block' : 'text-xs text-muted'}>
          Nationwide Projects Investments
        </div>
      </div>
    </div>
  );
}

export default function Login({ onLogin }) {
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!pass) return setError('Type the password first.');
    setBusy(true);
    setError('');
    try {
      const { role } = await api('login', { pass });
      onLogin(role, pass);
    } catch (err) {
      setError(err.status === 401 ? 'That password didn’t work. Check it and try again.' : err.message);
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between border-r border-line bg-surface p-12 lg:flex">
        <Wordmark />
        <div>
          <p className="max-w-md font-display text-[2.6rem] leading-[1.1] font-bold text-ink">
            Every dollar spent at Seisia, since day one.
          </p>
          <ul className="mt-8 space-y-3">
            {BUSINESSES.map((b) => (
              <li key={b.value} className="flex items-center gap-3 text-muted">
                <span className="inline-block h-4 w-2 rounded-[2px]" style={{ background: b.color }} />
                <span className="text-ink">{b.long}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted">Seisia, Cape York, Queensland</p>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Wordmark />
          </div>
          <h1 className="font-display text-3xl font-bold text-ink">Sign in</h1>
          <p className="mt-1 text-muted">Use the password you were given.</p>

          <div className="mt-8">
            <Label htmlFor="pass">Password</Label>
            <Input
              id="pass"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? 'pass-error' : undefined}
            />
            {error && (
              <p id="pass-error" className="mt-2 text-sm text-overdue">
                {error}
              </p>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" className="mt-6 w-full" disabled={busy}>
            {busy ? <Spinner className="size-4" /> : <IconLock className="size-4" />}
            {busy ? 'Checking…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
}
