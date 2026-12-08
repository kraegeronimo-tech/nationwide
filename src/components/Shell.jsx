import { useApp } from '../lib/store';
import { hrefFor } from '../lib/route';
import BusinessTags from './BusinessTags';
import { Wordmark } from './Login';
import { Button, Spinner, cx } from './ui';
import {
  IconOverview, IconBills, IconIncome, IconSuppliers, IconReport, IconPlus, IconLogout, IconRefresh,
} from './Icons';

const NAV = [
  { page: 'overview', label: 'Overview', Icon: IconOverview },
  { page: 'bills', label: 'Bills', Icon: IconBills },
  { page: 'income', label: 'Income', Icon: IconIncome },
  { page: 'suppliers', label: 'Suppliers', Icon: IconSuppliers },
  { page: 'report', label: 'Report', Icon: IconReport },
];

export default function Shell({ page, onLogout, tagTotals, loading, children }) {
  const { isAdmin, biz, setBiz, openForm, openIncomeForm, reload } = useApp();
  const onIncome = page === 'income';

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Desktop side nav */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <div className="px-2">
          <Wordmark />
        </div>
        <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
          {NAV.map(({ page: p, label, Icon }) => {
            const active = p === page;
            return (
              <a
                key={p}
                href={hrefFor(p)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex items-center gap-3 rounded-md px-3 py-2.5 font-medium',
                  active ? 'bg-wash text-ink' : 'text-muted hover:bg-page hover:text-ink',
                )}
              >
                {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-ink" />}
                <Icon className="size-5" />
                {label}
              </a>
            );
          })}
        </nav>
        {isAdmin && (
          <div className="mt-6 flex flex-col gap-2">
            <Button variant="primary" onClick={() => openForm()}>
              <IconPlus className="size-4" />
              Add a bill
            </Button>
            <Button variant="secondary" onClick={() => openIncomeForm()} className="text-moneyin">
              <IconPlus className="size-4" />
              Add income
            </Button>
          </div>
        )}
        <div className="mt-auto space-y-1 border-t border-line pt-4 text-sm">
          <p className="px-3 pb-2 text-muted">
            Signed in as <span className="font-medium text-ink">{isAdmin ? 'admin' : 'viewer'}</span>
            {!isAdmin && <span className="block">You can look, not change.</span>}
          </p>
          <button
            type="button"
            onClick={reload}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-muted hover:bg-page hover:text-ink"
          >
            {loading ? <Spinner className="size-4" /> : <IconRefresh className="size-4" />}
            Refresh
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-muted hover:bg-page hover:text-ink"
          >
            <IconLogout className="size-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <Wordmark compact />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={reload}
              aria-label="Refresh"
              className="grid size-10 place-items-center rounded-md text-muted hover:bg-page"
            >
              {loading ? <Spinner className="size-4" /> : <IconRefresh className="size-5" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="grid size-10 place-items-center rounded-md text-muted hover:bg-page"
            >
              <IconLogout className="size-5" />
            </button>
            {isAdmin && (
              <Button variant="primary" size="sm" onClick={() => (onIncome ? openIncomeForm() : openForm())}>
                <IconPlus className="size-4" />
                <span className="min-[430px]:hidden">Add</span>
                <span className="hidden min-[430px]:inline">{onIncome ? 'Add income' : 'Add a bill'}</span>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[78rem] px-4 pt-4 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-16">
          <div className="mb-6 border-b border-line pb-4 lg:mb-8">
            <BusinessTags value={biz} onChange={setBiz} totals={tagTotals} />
          </div>
          {children}
        </main>

        {/* Mobile bottom nav */}
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {NAV.map(({ page: p, label, Icon }) => {
            const active = p === page;
            return (
              <a
                key={p}
                href={hrefFor(p)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex flex-col items-center gap-1 py-2.5 text-xs font-medium',
                  active ? 'text-ink' : 'text-muted',
                )}
              >
                {active && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-ink" />}
                <Icon className="size-5" />
                {label}
              </a>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
