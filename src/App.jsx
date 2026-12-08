import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, PASS_KEY, ROLE_KEY } from './lib/api';
import { AppContext } from './lib/store';
import { useRoute } from './lib/route';
import { sum } from './lib/data';
import { BUSINESSES } from './lib/constants';
import Login from './components/Login';
import Shell from './components/Shell';
import Overview from './components/Overview';
import Bills from './components/Bills';
import Suppliers from './components/Suppliers';
import Report from './components/Report';
import Income from './components/Income';
import IncomeDetail from './components/IncomeDetail';
import IncomeForm from './components/IncomeForm';
import Drawer from './components/Drawer';
import BillDetail from './components/BillDetail';
import BillForm from './components/BillForm';
import { Button, Spinner } from './components/ui';

const BIZ_KEY = 'npi_biz';

export default function App() {
  const [role, setRole] = useState(() =>
    sessionStorage.getItem(PASS_KEY) ? sessionStorage.getItem(ROLE_KEY) : null,
  );

  const login = (r, pass) => {
    sessionStorage.setItem(PASS_KEY, pass);
    sessionStorage.setItem(ROLE_KEY, r);
    setRole(r);
  };
  const logout = useCallback(() => {
    sessionStorage.removeItem(PASS_KEY);
    sessionStorage.removeItem(ROLE_KEY);
    setRole(null);
  }, []);

  if (!role) return <Login onLogin={login} />;
  return <Tracker role={role} onLogout={logout} />;
}

function Tracker({ role, onLogout }) {
  const route = useRoute();
  const isAdmin = role === 'admin';
  const [rows, setRows] = useState([]);
  const [income, setIncome] = useState([]);
  const [incomeError, setIncomeError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [biz, setBizState] = useState(() => sessionStorage.getItem(BIZ_KEY) || 'all');
  const [panel, setPanel] = useState(null); // {mode:'view', id} | {mode:'form', initial, id}
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const setBiz = (v) => {
    sessionStorage.setItem(BIZ_KEY, v);
    setBizState(v);
  };

  const notify = useCallback((msg, tone = 'ok') => {
    clearTimeout(toastTimer.current);
    setToast({ msg, tone });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const guard = useCallback(
    (err) => {
      if (err?.status === 401) onLogout();
      throw err;
    },
    [onLogout],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [bills, inc] = await Promise.allSettled([api('list'), api('income-list')]);
      if (bills.status === 'rejected') throw bills.reason;
      setRows(bills.value.invoices || []);
      if (inc.status === 'fulfilled') {
        setIncome(inc.value.income || []);
        setIncomeError('');
      } else {
        setIncomeError(inc.reason?.message || 'Couldn’t load the income');
      }
    } catch (err) {
      if (err.status === 401) return onLogout();
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onLogout]);

  useEffect(() => {
    load();
  }, [load]);

  const replaceRow = (row) => setRows((rs) => rs.map((r) => (r.id === row.id ? row : r)));
  const replaceIncome = (row) => setIncome((rs) => rs.map((r) => (r.id === row.id ? row : r)));

  const actions = useMemo(
    () => ({
      async create(payload) {
        const { invoice } = await api('create', { method: 'POST', body: payload }).catch(guard);
        setRows((rs) => [invoice, ...rs]);
        return invoice;
      },
      async update(id, fields) {
        const { invoice } = await api('update', { method: 'PATCH', body: { id, ...fields } }).catch(guard);
        replaceRow(invoice);
        return invoice;
      },
      async remove(id) {
        await api('delete', { method: 'DELETE', params: { id } }).catch(guard);
        setRows((rs) => rs.filter((r) => r.id !== id));
      },
      income: {
        async create(payload) {
          const res = await api('income-create', { method: 'POST', body: payload }).catch(guard);
          setIncome((rs) => [res.income, ...rs]);
          return res.income;
        },
        async update(id, fields) {
          const res = await api('income-update', { method: 'PATCH', body: { id, ...fields } }).catch(guard);
          replaceIncome(res.income);
          return res.income;
        },
        async remove(id) {
          await api('income-delete', { method: 'DELETE', params: { id } }).catch(guard);
          setIncome((rs) => rs.filter((r) => r.id !== id));
        },
      },
      /** Run a change over many bills, four at a time. Returns how many failed. */
      async bulk(ids, fn) {
        let failed = 0;
        const queue = [...ids];
        const worker = async () => {
          while (queue.length) {
            const id = queue.shift();
            try {
              await fn(id);
            } catch (err) {
              if (err?.status === 401) throw err;
              failed++;
            }
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
        return failed;
      },
    }),
    [guard],
  );

  const visible = useMemo(
    () => (biz === 'all' ? rows : rows.filter((r) => r.business_unit === biz)),
    [rows, biz],
  );

  const visibleIncome = useMemo(
    () => (biz === 'all' ? income : income.filter((r) => r.business_unit === biz)),
    [income, biz],
  );

  const tagTotals = useMemo(() => {
    const t = { all: sum(rows) };
    for (const b of BUSINESSES) t[b.value] = sum(rows.filter((r) => r.business_unit === b.value));
    return t;
  }, [rows]);

  const ctx = {
    role,
    isAdmin,
    rows,
    visible,
    income,
    visibleIncome,
    incomeError,
    biz,
    setBiz,
    actions,
    notify,
    reload: load,
    openBill: (id) => setPanel({ mode: 'view', id }),
    openForm: (initial = null, id = null) => setPanel({ mode: 'form', initial, id }),
    openIncome: (id) => setPanel({ mode: 'income-view', id }),
    openIncomeForm: (initial = null, id = null) => setPanel({ mode: 'income-form', initial, id }),
    closePanel: () => setPanel(null),
  };

  const isIncomePanel = panel?.mode?.startsWith('income');
  const isForm = panel?.mode === 'form' || panel?.mode === 'income-form';
  const panelRow = panel?.id ? (isIncomePanel ? income : rows).find((r) => r.id === panel.id) : null;
  const panelLabel = !panel
    ? ''
    : isIncomePanel
      ? isForm
        ? panel.id ? 'Edit income' : 'Add income'
        : 'Income details'
      : isForm
        ? panel.id ? 'Edit bill' : 'Add a bill'
        : 'Bill details';

  let page;
  if (loading && !rows.length) {
    page = (
      <div className="flex items-center gap-3 py-24 text-muted">
        <Spinner /> Loading every bill…
      </div>
    );
  } else if (loadError && !rows.length) {
    page = (
      <div className="rounded-lg border border-line bg-surface px-6 py-10">
        <p className="font-display text-lg font-semibold">Couldn’t load the bills</p>
        <p className="mt-1 text-muted">{loadError}</p>
        <Button className="mt-4" variant="primary" onClick={load}>
          Try again
        </Button>
      </div>
    );
  } else if (route.page === 'bills') page = <Bills key={JSON.stringify(route.query)} query={route.query} />;
  else if (route.page === 'income') page = <Income />;
  else if (route.page === 'suppliers') page = <Suppliers />;
  else if (route.page === 'report') page = <Report />;
  else page = <Overview />;

  return (
    <AppContext.Provider value={ctx}>
      <Shell page={route.page} onLogout={onLogout} tagTotals={tagTotals} loading={loading}>
        {page}
      </Shell>

      <Drawer
        open={!!panel && (isForm || !!panelRow)}
        onClose={() => setPanel(null)}
        label={panelLabel}
        wide={isForm}
      >
        {panel?.mode === 'view' && panelRow && <BillDetail row={panelRow} />}
        {panel?.mode === 'form' && (
          <BillForm key={`${panel.id || 'new'}-${panel.initial?._dupe || ''}`} id={panel.id} initial={panel.initial} />
        )}
        {panel?.mode === 'income-view' && panelRow && <IncomeDetail row={panelRow} />}
        {panel?.mode === 'income-form' && (
          <IncomeForm key={`${panel.id || 'new'}-${panel.initial?._dupe || ''}`} id={panel.id} initial={panel.initial} />
        )}
      </Drawer>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4 lg:bottom-6">
        {toast && (
          <div
            className={
              'pointer-events-auto rounded-md px-4 py-3 text-sm font-medium text-white shadow-[0_12px_24px_-12px_rgba(18,52,59,0.6)] ' +
              (toast.tone === 'error' ? 'bg-overdue' : 'bg-ink')
            }
          >
            {toast.msg}
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
