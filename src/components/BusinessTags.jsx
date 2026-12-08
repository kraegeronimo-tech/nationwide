import { BUSINESSES } from '../lib/constants';
import { moneyShort } from '../lib/format';
import { cx } from './ui';

const TAGS = [{ value: 'all', label: 'All', long: 'All businesses', color: '#12343B' }, ...BUSINESSES];

// Freight consignment tag shape: pointed left end where the punched hole sits.
const TAG_SHAPE = '[clip-path:polygon(14px_0,100%_0,100%_100%,14px_100%,0_50%)]';

/**
 * Business switcher, styled like the cardboard freight tags tied to
 * Sea Swift consignments. The active tag is lifted off the line.
 */
export default function BusinessTags({ value, onChange, totals }) {
  return (
    <div
      role="radiogroup"
      aria-label="Which business"
      className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pt-3 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {TAGS.map((t, i) => {
        const active = value === t.value;
        const total = totals?.[t.value];
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(t.value)}
            className={cx(
              'group relative shrink-0 rounded-md text-left focus-visible:outline-offset-4',
              'motion-safe:transition-transform motion-safe:duration-200',
              active ? '-translate-y-1.5' : 'hover:-translate-y-0.5',
            )}
            style={{ rotate: active ? (i % 2 ? '1deg' : '-1deg') : '0deg' }}
          >
            <span
              className={cx(
                'block motion-safe:transition-[filter] motion-safe:duration-200',
                active
                  ? 'drop-shadow-[0_6px_6px_rgba(18,52,59,0.28)]'
                  : 'drop-shadow-[0_1px_0_rgba(18,52,59,0.18)]',
              )}
            >
              <span
                className={cx(TAG_SHAPE, 'relative flex h-[3.25rem] items-center pr-4 pl-9')}
                style={{
                  background: active ? t.color : `color-mix(in srgb, ${t.color} 11%, white)`,
                  color: active ? '#fff' : '#12343B',
                }}
              >
                {/* punched hole with its reinforcing ring */}
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-[11px] size-[11px] -translate-y-1/2 rounded-full bg-page"
                  style={{
                    boxShadow: `0 0 0 2.5px ${active ? 'rgba(255,255,255,0.55)' : `color-mix(in srgb, ${t.color} 35%, white)`}`,
                  }}
                />
                {/* perforation */}
                <span
                  aria-hidden="true"
                  className="absolute inset-y-2 left-[29px] border-l border-dashed"
                  style={{ borderColor: active ? 'rgba(255,255,255,0.45)' : `color-mix(in srgb, ${t.color} 40%, white)` }}
                />
                <span className="flex flex-col leading-tight">
                  <span className="font-display text-[0.95rem] font-semibold">{t.label}</span>
                  <span
                    className={cx('text-xs tabular-nums', active ? 'text-white/80' : 'text-muted')}
                  >
                    {total === undefined ? ' ' : moneyShort(total)}
                  </span>
                </span>
                {!active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 right-0 w-1"
                    style={{ background: t.color }}
                  />
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
