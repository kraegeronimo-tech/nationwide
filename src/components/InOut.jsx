import { useMemo } from 'react';
import { bizMeta } from '../lib/constants';
import { inOut, inOutByBusiness } from '../lib/data';
import { money } from '../lib/format';
import { hrefFor } from '../lib/route';
import { Profit, Section, cx } from './ui';

/**
 * Money in vs money out, and profit or loss.
 * Income counts trading money only (not owner money, loans, transfers or "not sure yet").
 */
export default function InOut({ bills, income, biz, title = 'Money in vs money out', hasIncome = true, onPick }) {
  const totals = useMemo(() => inOut(bills, income), [bills, income]);
  const perBiz = useMemo(() => (biz === 'all' ? inOutByBusiness(bills, income) : []), [bills, income, biz]);
  const b = biz === 'all' ? null : bizMeta(biz);

  return (
    <Section
      title={title}
      aside={b ? b.label : 'All businesses'}
    >
      {!hasIncome && (
        <p className="border-b border-line bg-page px-5 py-3 text-sm text-muted">
          No income added yet. Add income or ask Claude to load the bank deposits.{' '}
          <a href={hrefFor('income')} className="font-medium text-resort hover:underline">
            Go to Income
          </a>
        </p>
      )}
      <div className="grid sm:grid-cols-3 sm:divide-x sm:divide-line">
        <div className="px-5 py-5 sm:px-6">
          <p className="text-sm text-muted">Money in</p>
          <p className="mt-1 font-display text-[1.75rem] leading-tight font-bold text-moneyin tabular-nums">
            {money(totals.moneyIn)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {totals.toCome > 0 ? (
              <span className="text-owing">{money(totals.toCome)} still to come in</span>
            ) : (
              'Nothing still to come in'
            )}
          </p>
        </div>
        <div className="border-t border-line px-5 py-5 sm:border-t-0 sm:px-6">
          <p className="text-sm text-muted">Money out</p>
          <p className="mt-1 font-display text-[1.75rem] leading-tight font-bold tabular-nums">{money(totals.out)}</p>
          <p className="mt-1 text-sm text-muted">Every bill, paid or owing</p>
        </div>
        <div className="border-t border-line px-5 py-5 sm:border-t-0 sm:px-6">
          <p className="text-sm text-muted">{totals.profit < 0 ? 'Loss' : 'Profit'}</p>
          <p className="mt-1 font-display text-[1.75rem] leading-tight font-bold">
            <Profit value={totals.profit} />
          </p>
          <p className="mt-1 text-sm text-muted">Money in less money out</p>
        </div>
      </div>

      {totals.notIncome > 0 && (
        <p className="border-t border-line px-5 py-3 text-sm text-muted">
          Also {money(totals.notIncome)} came in from owners, loans, transfers or is not sorted yet. That isn’t counted
          as income.
        </p>
      )}

      {biz === 'all' && (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="py-3 pl-5 font-medium">Business</th>
                <th className="px-3 py-3 text-right font-medium">Money in</th>
                <th className="px-3 py-3 text-right font-medium">Money out</th>
                <th className="px-3 py-3 text-right font-medium">Profit or loss</th>
                <th className="py-3 pr-5 pl-3 text-right font-medium">Still to come in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {perBiz.map((r) => (
                <tr key={r.value} className={cx(onPick && 'cursor-pointer hover:bg-page')} onClick={() => onPick?.(r.value)}>
                  <td className="py-3 pl-5">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="inline-block h-3 w-1.5 rounded-[2px]" style={{ background: r.color }} />
                      {r.label}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right text-moneyin tabular-nums">{money(r.moneyIn)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{money(r.out)}</td>
                  <td className="px-3 py-3 text-right font-medium">
                    <Profit value={r.profit} />
                  </td>
                  <td className={cx('py-3 pr-5 pl-3 text-right tabular-nums', r.toCome ? 'text-owing' : 'text-muted')}>
                    {r.toCome ? money(r.toCome) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
