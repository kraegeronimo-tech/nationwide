import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { IconClose } from './Icons';
import { cx } from './ui';

/** Side panel that slides in from the right (full screen on phones). */
export default function Drawer({ open, onClose, label, wide, children }) {
  const reduce = useReducedMotion();
  const panelRef = useRef(null);
  const lastFocus = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[role="alertdialog"]')) closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      lastFocus.current?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-ink/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className={cx(
              'absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-surface focus:outline-none',
              'shadow-[-24px_0_48px_-24px_rgba(18,52,59,0.35)]',
              wide ? 'sm:max-w-[40rem]' : 'sm:max-w-[34rem]',
            )}
            initial={reduce ? { opacity: 0 } : { x: '100%' }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={reduce ? { duration: 0 } : { type: 'tween', ease: [0.22, 1, 0.36, 1], duration: 0.32 }}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <p className="font-display text-base font-semibold text-muted">{label}</p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-10 place-items-center rounded-md text-muted hover:bg-page hover:text-ink"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
