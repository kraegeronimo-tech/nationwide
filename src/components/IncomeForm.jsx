import { useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { fileToBase64 } from '../lib/api';
import { BUSINESSES, INCOME_STATUSES, METHOD_OPTIONS, incKey, isTrading } from '../lib/constants';
import { num, todayISO } from '../lib/format';
import { Button, Input, Label, Select, Textarea, IncomeCategoryOptions, Spinner, cx } from './ui';
import { IconPaperclip, IconClose } from './Icons';

const MAX_BYTES = 10 * 1024 * 1024;

function fromRow(r, biz) {
  const s = (v) => (v === null || v === undefined ? '' : String(v));
  if (!r) {
    return {
      received_date: todayISO(),
      source: '',
      amount: '',
      gst_amount: '',
      business_unit: biz && biz !== 'all' ? biz : 'grocery',
      category: 'card_sales',
      method: '',
      reference: '',
      status: 'received',
      description: '',
      notes: '',
    };
  }
  return {
    received_date: s(r.received_date).slice(0, 10) || todayISO(),
    source: s(r.source),
    amount: r.amount === null || r.amount === undefined ? '' : num(r.amount).toFixed(2),
    gst_amount: r.gst_amount === null || r.gst_amount === undefined ? '' : num(r.gst_amount).toFixed(2),
    business_unit: r.business_unit || 'grocery',
    category: incKey(r.category),
    method: s(r.method),
    reference: s(r.reference),
    status: r.status === 'invoiced' ? 'invoiced' : 'received',
    description: s(r.description),
    notes: s(r.notes),
  };
}

export default function IncomeForm({ id, initial }) {
  const { income, biz, actions, notify, openIncome, closePanel } = useApp();
  const [f, setF] = useState(() => fromRow(initial, biz));
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);
  const existing = id ? income.find((r) => r.id === id) : null;

  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const sources = useMemo(() => {
    const seen = new Map();
    for (const r of income) {
      const n = (r.source || '').trim();
      if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [income]);

  const methods = useMemo(() => {
    const all = new Set(METHOD_OPTIONS);
    for (const r of income) if (r.method) all.add(r.method);
    return [...all];
  }, [income]);

  const fillGst = () => {
    const a = num(f.amount);
    if (!a) return setErrors((p) => ({ ...p, amount: 'Put the amount in first.' }));
    setF((p) => ({ ...p, gst_amount: (a / 11).toFixed(2) }));
  };

  const pickFile = (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    const okType = picked.type === 'application/pdf' || picked.type.startsWith('image/');
    if (!okType) return setErrors((p) => ({ ...p, file: 'Only PDFs or photos can be attached.' }));
    if (picked.size > MAX_BYTES) return setErrors((p) => ({ ...p, file: 'That file is over 10 MB. Try a smaller one.' }));
    setErrors((p) => ({ ...p, file: undefined }));
    setFile(picked);
  };

  const validate = () => {
    const e = {};
    if (!f.source.trim()) e.source = 'Who paid the money?';
    if (!f.amount || num(f.amount) <= 0) e.amount = 'Put in the amount, including GST.';
    if (f.gst_amount && num(f.gst_amount) > num(f.amount)) e.gst_amount = 'GST can’t be more than the amount.';
    if (!f.received_date) e.received_date = 'Pick the date.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        received_date: f.received_date,
        source: f.source.trim(),
        amount: num(f.amount).toFixed(2),
        gst_amount: f.gst_amount === '' ? '' : num(f.gst_amount).toFixed(2),
        business_unit: f.business_unit,
        category: f.category,
        method: f.method.trim(),
        reference: f.reference.trim(),
        status: f.status,
        description: f.description.trim(),
        notes: f.notes.trim(),
      };
      if (file) {
        payload.file_base64 = await fileToBase64(file);
        payload.file_name = file.name.replace(/[^\w.\-() ]+/g, '_');
        payload.file_type = file.type;
      }
      const saved = id ? await actions.income.update(id, payload) : await actions.income.create(payload);
      notify(id ? 'Changes saved' : 'Income added');
      if (file && !saved.file_url) notify('Saved, but the file didn’t upload. Try attaching it again.', 'error');
      openIncome(saved.id);
    } catch (err) {
      notify(err.message, 'error');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="flex-1 space-y-6 px-5 py-6 sm:px-7">
        <h2 className="font-display text-2xl font-bold">{id ? 'Edit income' : 'Add income'}</h2>

        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <Field id="source" label="From" hint="(who paid)" error={errors.source}>
            <Input
              id="source"
              list="source-list"
              autoComplete="off"
              value={f.source}
              onChange={set('source')}
              placeholder="e.g. Tyro settlement"
            />
            <datalist id="source-list">
              {sources.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field id="received_date" label="Date" error={errors.received_date}>
            <Input id="received_date" type="date" value={f.received_date} onChange={set('received_date')} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="amount" label="Amount" hint="incl. GST" error={errors.amount}>
            <MoneyInput id="amount" value={f.amount} onChange={set('amount')} />
          </Field>
          <Field id="gst_amount" label="GST" hint="(optional)" error={errors.gst_amount}>
            <div className="flex gap-2">
              <MoneyInput id="gst_amount" value={f.gst_amount} onChange={set('gst_amount')} />
              <Button onClick={fillGst} title="Fill GST as 1/11 of the amount">
                Work out GST
              </Button>
            </div>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Business</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BUSINESSES.map((b) => {
              const on = f.business_unit === b.value;
              return (
                <label
                  key={b.value}
                  className={cx(
                    'flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-resort',
                    on ? 'text-white' : 'border-line text-ink hover:border-muted',
                  )}
                  style={on ? { background: b.color, borderColor: b.color } : undefined}
                >
                  <input
                    type="radio"
                    name="business_unit"
                    value={b.value}
                    checked={on}
                    onChange={set('business_unit')}
                    className="sr-only"
                  />
                  {!on && <span className="inline-block h-3 w-1.5 rounded-[2px]" style={{ background: b.color }} />}
                  {b.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="category" label="Category">
            <Select id="category" value={f.category} onChange={set('category')}>
              <IncomeCategoryOptions />
            </Select>
            {!isTrading(f.category) && (
              <p className="mt-1.5 text-sm text-muted">Shown on its own. It won’t count as income or profit.</p>
            )}
          </Field>
          <Field id="method" label="How it came in" hint="(pick or type)">
            <Input id="method" list="method-list" autoComplete="off" value={f.method} onChange={set('method')} />
            <datalist id="method-list">
              {methods.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="reference" label="Reference" hint="(optional)">
            <Input id="reference" value={f.reference} onChange={set('reference')} placeholder="Bank ref, booking no." />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Status</legend>
            <div className="inline-flex rounded-md border border-line p-1">
              {INCOME_STATUSES.map((s) => {
                const on = f.status === s.value;
                return (
                  <label
                    key={s.value}
                    className={cx(
                      'cursor-pointer rounded px-4 py-1.5 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-resort',
                      on ? 'text-white' : 'text-muted hover:text-ink',
                    )}
                    style={on ? { background: s.color } : undefined}
                  >
                    <input
                      type="radio"
                      name="status"
                      value={s.value}
                      checked={on}
                      onChange={set('status')}
                      className="sr-only"
                    />
                    {s.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <Field id="description" label="What was it for?">
          <Input id="description" value={f.description} onChange={set('description')} placeholder="Short description" />
        </Field>

        <Field id="notes" label="Notes" hint="(optional)">
          <Textarea id="notes" rows={3} value={f.notes} onChange={set('notes')} />
        </Field>

        <div>
          <p className="mb-1.5 text-sm font-medium">Attach a file</p>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,image/*"
            onChange={pickFile}
            className="sr-only"
            id="income-file"
          />
          {file ? (
            <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-page px-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <IconPaperclip className="size-4 shrink-0 text-muted" />
                <span className="truncate font-medium">{file.name}</span>
                <span className="shrink-0 text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
              </span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="Remove file"
                className="grid size-8 shrink-0 place-items-center rounded text-muted hover:bg-wash hover:text-ink"
              >
                <IconClose className="size-4" />
              </button>
            </div>
          ) : (
            <label
              htmlFor="income-file"
              className="flex cursor-pointer flex-col items-center rounded-md border border-dashed border-[#b6c7c4] px-4 py-5 text-center hover:border-muted hover:bg-page"
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
              tabIndex={0}
            >
              <IconPaperclip className="size-5 text-muted" />
              <span className="mt-1 text-sm font-medium">Choose a PDF or photo</span>
              <span className="text-xs text-muted">Up to 10 MB</span>
            </label>
          )}
          {existing?.file_url && !file && (
            <p className="mt-2 text-sm text-muted">
              Already attached: <span className="text-ink">{existing.file_name || 'file'}</span>. A new file replaces it.
            </p>
          )}
          {errors.file && <p className="mt-1.5 text-sm text-overdue">{errors.file}</p>}
        </div>
      </div>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3 sm:px-7">
        <Button onClick={() => (id ? openIncome(id) : closePanel())} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving && <Spinner className="size-4" />}
          {saving ? 'Saving…' : id ? 'Save changes' : 'Add income'}
        </Button>
      </div>
    </form>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      {children}
      {error && <p className="mt-1.5 text-sm text-overdue">{error}</p>}
    </div>
  );
}

function MoneyInput({ id, value, onChange }) {
  return (
    <div className="relative min-w-0 flex-1">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">$</span>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        value={value}
        onChange={onChange}
        className="pl-7 tabular-nums"
      />
    </div>
  );
}
