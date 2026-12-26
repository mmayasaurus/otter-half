// A small panel that opens over the table and goes away with a tap anywhere else or Escape.
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';

export function Peek({ label, trigger, title, children, above = false, className, side = 'left' }: {
  label: string; trigger: ReactNode; title: string; children: ReactNode; above?: boolean; className?: string; side?: 'left' | 'right';
}): ReactElement {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); // the shell would also drop the bid I am building
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        ref={button} type="button" aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined} className={className}
        onClick={() => {
          sfx.play('tap');
          setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id} role="region" aria-label={title}
          className={cx('ld-in absolute z-30 w-max max-w-[17rem] rounded-control border border-line bg-surface p-3 text-left shadow-pop', above ? 'bottom-full mb-2' : 'top-full mt-1', side === 'right' ? 'right-0' : 'left-0')}
        >
          <p className="mb-1.5 text-sm font-bold">{title}</p>
          {children}
        </div>
      )}
    </div>
  );
}
