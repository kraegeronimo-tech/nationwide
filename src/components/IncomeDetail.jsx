import { useState } from 'react';
import { useApp } from '../lib/store';
import { bizMeta, incGroup, incLabel, isTrading } from '../lib/constants';
import { money, dateLabel, num, todayISO } from '../lib/format';
import { Button, BizMark, Confirm, IncomeStatusBadge, Spinner } from './ui';
import { IconCheck, IconPencil, IconCopy, IconTrash, IconExternal, IconPaperclip } from './Icons';

function fileKind(row) {
  const name = (row.file_name || row.file_url || '').toLowerCase().split('?')[0];
  if (/\.pdf$/.test(name)) return 'pdf';
  if (/\.(png|jpe?g|gif|webp|heic|avif)$/.test(name)) return 'image';
  return 'other';
}

export default function IncomeDetail({ row }) {
  const { isAdmin, actions, notify, openIncomeForm, closePanel } = useApp();
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(false);
  const b = bizMeta(row.business_unit);
  const kind = row.file_url ? fileKind(row) : null;
  const counts = isTrading(row.category);

  const markReceived = async () => {
    setBusy('received');
    try {
      await actions.income.update(row.id, { status: 'received' });
      notify('Marked as received');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await actions.income.remove(row.id);
      notify('Income entry deleted');
      closePanel();
    } catch (err) {
      notify(err.message, 'error');
      setBusy('');
      setConfirm(false);
    }
  };

  const duplicate = () => {
    // eslint-disable-next-line no-unused-vars
    const { id, reference, file_url, file_name, created_at, updated_at, ...rest } = row;
    openIncomeForm({ ...rest, received_date: todayISO(), _dupe: Date.now() });
  };

  const facts = [
    ['Date', dateLabel(row.received_date) || 'Not set'],
    ['Reference', row.reference || 'None'],
    ['Business', <BizMark key="b" value={row.business_unit} />],
    ['Category', <span key="c">{incLabel(row.category)} <span className="text-muted">· {incGroup(row.category)}</span></span>],
    ['How it came in', row.method ? row.method.charAt(0).toUpperCase() + row.method.slice(1) : 'Not recorded'],
    ['GST', row.gst_amount === null || row.gst_amount === undefined ? 'Not recorded' : money(row.gst_amount)],
  ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="px-5 pt-6 pb-5 sm:px-7" style={{ boxShadow: `inset 4px 0 0 ${b.color}` }}>
        <p className="text-sm text-muted">Money in from</p>
        <p className="font-display text-2xl leading-tight font-bold text-ink">{row.source}</p>
        {row.description && <p className="mt-1.5 break-words text-muted">{row.description}</p>}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <p
            className={
              'font-display text-[2.5rem] leading-none font-bold tabular-nums ' + (counts ? 'text-moneyin' : 'text-ink')
            }
          >
            {money(row.amount)}
          </p>
          <IncomeStatusBadge status={row.status} />
        </div>
        {!counts && (
          <p className="mt-3 rounded-md bg-page px-3 py-2 text-sm text-muted">
            This is money put in or moved between accounts, so it isn’t counted as income or profit.
          </p>
        )}
        {isAdmin && (
          <div className="mt-5 flex flex-wrap gap-2">
            {row.status === 'invoiced' && (
              <Button variant="paid" onClick={markReceived} disabled={!!busy}>
                {busy === 'received' ? <Spinner className="size-4" /> : <IconCheck className="size-4" />}
                Mark received
              </Button>
            )}
            <Button onClick={() => openIncomeForm(row, row.id)}>
              <IconPencil className="size-4" />
              Edit
            </Button>
            <Button onClick={duplicate}>
              <IconCopy className="size-4" />
              Duplicate
            </Button>
            <Button variant="dangerQuiet" onClick={() => setConfirm(true)}>
              <IconTrash className="size-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-1 border-y border-line sm:grid-cols-2">
        {facts.map(([k, v], i) => (
          <div
            key={k}
            className={
              'border-line px-5 py-3 sm:px-7 ' +
              (i > 0 ? 'border-t ' : '') +
              (i === 1 ? 'sm:border-t-0 ' : '') +
              (i % 2 === 1 ? 'sm:border-l' : '')
            }
          >
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-0.5 font-medium break-words text-ink">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-6 px-5 py-6 sm:px-7">
        <div>
          <h3 className="font-display font-semibold">Notes</h3>
          <p className="mt-1 whitespace-pre-wrap break-words text-muted">{row.notes || 'No notes.'}</p>
        </div>
        <div>
          <h3 className="font-display font-semibold">Attachment</h3>
          {!row.file_url && <p className="mt-1 text-muted">No file attached.</p>}
          {row.file_url && (
            <>
              <a
                href={row.file_url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex max-w-full items-center gap-2 font-medium text-resort hover:underline"
              >
                <IconPaperclip className="size-4 shrink-0" />
                <span className="truncate">{row.file_name || 'Open file'}</span>
                <IconExternal className="size-4 shrink-0" />
              </a>
              {kind === 'pdf' && (
                <iframe
                  title={row.file_name || 'Attached PDF'}
                  src={row.file_url}
                  className="mt-3 h-[28rem] w-full rounded-md border border-line bg-page"
                />
              )}
              {kind === 'image' && (
                <img
                  src={row.file_url}
                  alt={row.file_name || 'Attached image'}
                  className="mt-3 max-h-[32rem] w-full rounded-md border border-line bg-page object-contain"
                />
              )}
            </>
          )}
        </div>
        <p className="text-xs text-muted">
          Added {dateLabel(row.created_at)}
          {row.updated_at && row.updated_at !== row.created_at && ` · last changed ${dateLabel(row.updated_at)}`}
          {row.gst_amount ? ` · ${money(num(row.amount) - num(row.gst_amount))} before GST` : ''}
        </p>
      </div>

      <Confirm
        open={confirm}
        title="Delete this income entry?"
        busy={busy === 'delete'}
        onCancel={() => setConfirm(false)}
        onConfirm={remove}
      >
        {row.source}, {money(row.amount)} on {dateLabel(row.received_date)}. This can’t be undone.
      </Confirm>
    </div>
  );
}
