import { useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { fileToBase64 } from '../lib/api';
import { BUSINESSES, PAID_BY_OPTIONS, STATUSES, catKey } from '../lib/constants';
import { money, dateLabel, num, todayISO } from '../lib/format';
import { findDuplicates } from '../lib/data';
import { Button, Input, Label, Select, Textarea, CategoryOptions, Spinner, cx } from './ui';
import { IconAlert, IconPaperclip, IconClose } from './Icons';

const MAX_BYTES = 10 * 1024 * 1024;

function blank() {
  return {
    supplier: '',
    invoice_number: '',
    invoice_date: todayISO(),
    due_date: '',
    amount: '',
    gst_amount: '',
    business_unit: 'grocery',
    category: 'stock',
    paid_by: '',
    status: 'unpaid',
    description: '',
    notes: '',
  };
}

function fromRow(r) {
  const s = (v) => (v === null || v === undefined ? '' : String(v));
  return {
    supplier: s(r.supplier),
    invoice_number: s(r.invoice_number),
    invoice_date: s(r.invoice_date).slice(0, 10) || todayISO(),
    due_date: s(r.due_date).slice(0, 10),
    amount: r.amount === null || r.amount === undefined ? '' : num(r.amount).toFixed(2),
    gst_amount: r.gst_amount === null || r.gst_amount === undefined ? '' : num(r.gst_amount).toFixed(2),
    business_unit: r.business_unit || 'grocery',
    category: catKey(r.category),
    paid_by: s(r.paid_by),
    status: r.status || 'unpaid',
    description: s(r.description),
    notes: s(r.notes),
  };
}

export default function BillForm({ id, initial }) {
  const { rows, actions, notify, openBill, closePanel } = useApp();
  const [f, setF] = useState(() => (initial ? fromRow(initial) : blank()));
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dupeOk, setDupeOk] = useState(false);
  const fileInput = useRef(null);
  const existing = id ? rows.find((r) => r.id === id) : null;

  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
    if (k === 'supplier' || k === 'amount' || k === 'invoice_date') setDupeOk(false);
  };

  const suppliers = useMemo(() => {
    const seen = new Map();
    for (const r of rows) {
      const n = (r.supplier || '').trim();
      if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const paidByOptions = useMemo(() => {
    const all = new Set(PAID_BY_OPTIONS);
    for (const r of rows) if (r.paid_by) all.add(r.paid_by);
    return [...all];
  }, [rows]);

  const dupes = useMemo(() => findDuplicates(rows, { id, ...f }), [rows, id, f]);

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
    if (!f.supplier.trim()) e.supplier = 'Who is the bill from?';
    if (!f.amount || num(f.amount) <= 0) e.amount = 'Put in the amount, including GST.';
    if (f.gst_amount && num(f.gst_amount) > num(f.amount)) e.gst_amount = 'GST can’t be more than the amount.';
    if (!f.invoice_date) e.invoice_date = 'Pick the bill date.';
    if (f.due_date && f.invoice_date && f.due_date < f.invoice_date) e.due_date = 'Due date is before the bill date.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (dupes.length && !dupeOk) {
      setDupeOk(true);
      document.getElementById('dupe-warning')?.scrollIntoView({ block: 'center' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        supplier: f.supplier.trim(),
        invoice_number: f.invoice_number.trim(),
        invoice_date: f.invoice_date,
        due_date: f.due_date,
        amount: num(f.amount).toFixed(2),
        gst_amount: f.gst_amount === '' ? '' : num(f.gst_amount).toFixed(2),
        business_unit: f.business_unit,
        category: f.category,
        paid_by: f.paid_by.trim(),
        status: f.status,
        description: f.description.trim(),
        notes: f.notes.trim(),
      };
      if (file) {
        payload.file_base64 = await fileToBase64(file);
        payload.file_name = file.name.replace(/[^\w.\-() ]+/g, '_');
        payload.file_type = file.type;
      }
      let saved;
      if (id) {
        saved = await actions.update(id, payload);
        notify('Changes saved');
      } else {
        saved = await actions.create(payload);
        notify('Bill added');
      }
      if (file && !saved.file_url) notify('Saved, but the file didn’t upload. Try attaching it again.', 'error');
      openBill(saved.id);
    } catch (err) {
      notify(err.message, 'error');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="flex-1 space-y-6 px-5 py-6 sm:px-7">
        <h2 className="font-display text-2xl font-bold">{id ? 'Edit bill' : 'Add a bill'}</h2>

        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <Field id="supplier" label="Supplier" error={errors.supplier}>
            <Input
              id="supplier"
              list="supplier-list"
              autoComplete="off"
              value={f.supplier}
              onChange={set('supplier')}
              placeholder="e.g. Sea Swift"
            />
            <datalist id="supplier-list">
              {suppliers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field id="invoice_number" label="Invoice no." hint="(if any)">
            <Input id="invoice_number" value={f.invoice_number} onChange={set('invoice_number')} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="invoice_date" label="Bill date" error={errors.invoice_date}>
            <Input id="invoice_date" type="date" value={f.invoice_date} onChange={set('invoice_date')} />
          </Field>
          <Field id="due_date" label="Due date" hint="(optional)" error={errors.due_date}>
            <Input id="due_date" type="date" value={f.due_date} onChange={set('due_date')} />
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

        {dupes.length > 0 && (
          <div
            id="dupe-warning"
            role="alert"
            className="rounded-md border border-[#ecd49b] bg-[#fbf4e2] px-4 py-3 text-sm text-[#6d4b05]"
          >
            <p className="flex items-center gap-2 font-semibold">
              <IconAlert className="size-4" /> This might already be in
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {dupes.slice(0, 3).map((d) => (
                <li key={d.id}>
                  {d.supplier}, {money(d.amount)} on {dateLabel(d.invoice_date)}
                  {d.invoice_number ? ` (invoice ${d.invoice_number})` : ''}
                </li>
              ))}
            </ul>
            <p className="mt-1.5">
              {dupeOk ? 'Press “Save anyway” if this is a different bill.' : 'Same supplier and amount within 7 days.'}
            </p>
          </div>
        )}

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
              <CategoryOptions />
            </Select>
          </Field>
          <Field id="paid_by" label="Paid by" hint="(pick or type)">
            <Input id="paid_by" list="paidby-list" autoComplete="off" value={f.paid_by} onChange={set('paid_by')} />
            <datalist id="paidby-list">
              {paidByOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Status</legend>
          <div className="inline-flex rounded-md border border-line p-1">
            {STATUSES.map((s) => {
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

        <Field id="description" label="What was it for?">
          <Input id="description" value={f.description} onChange={set('description')} placeholder="Short description" />
        </Field>

        <Field id="notes" label="Notes" hint="(optional)">
          <Textarea id="notes" rows={3} value={f.notes} onChange={set('notes')} />
        </Field>

        <div>
          <p className="mb-1.5 text-sm font-medium">Attach the bill</p>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,image/*"
            onChange={pickFile}
            className="sr-only"
            id="bill-file"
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
              htmlFor="bill-file"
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
        <Button onClick={() => (id ? openBill(id) : closePanel())} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving && <Spinner className="size-4" />}
          {saving ? 'Saving…' : dupes.length && dupeOk ? 'Save anyway' : id ? 'Save changes' : 'Add bill'}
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
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-overdue">
          {error}
        </p>
      )}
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
