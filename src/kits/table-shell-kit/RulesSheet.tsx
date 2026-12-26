// How to play: a pager over 3 to 6 short pages (spec 4.13).
import { useEffect, useRef, useState, type PointerEvent, type ReactElement } from 'react';
import { Button, cx } from '@/core/ui';
import { HONOUR_LINE, TIDE_HONOUR_LINE } from './copy';
import { rulesBlocks } from './result';
import { SheetOrInline } from './small/SheetOrInline';
import type { RulesPage } from './types';

export interface RulesSheetProps {
  pages: RulesPage[];
  honourLine?: boolean;
  open?: boolean;
  onClose?(): void;
  title?: string;
  onOurRules?(): void;
  /** The game has a bot: the last page says how the Tide plays. */
  tideLine?: boolean;
}

const SWIPE_PX = 48;

export function RulesSheet({ pages, honourLine, open, onClose, title = 'How to play', onOurRules, tideLine }: RulesSheetProps): ReactElement {
  const [index, setIndex] = useState(0);
  const from = useRef<{ x: number; y: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const at = Math.min(index, Math.max(0, pages.length - 1));
  const page = pages[at];
  const last = at >= pages.length - 1;

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);
  useEffect(() => {
    if (import.meta.env.DEV && (pages.length < 3 || pages.length > 6)) console.warn(`[table] rules need 3 to 6 pages, this game has ${pages.length}`);
  }, [pages.length]);

  const turn = (by: number): void => {
    const next = at + by;
    if (next < 0 || next >= pages.length) return;
    setIndex(next);
    heading.current?.focus({ preventScroll: true });
  };
  const down = (e: PointerEvent): void => {
    from.current = { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent): void => {
    const start = from.current;
    from.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.5) turn(dx < 0 ? 1 : -1);
  };

  const footer = (
    <div className="flex items-center gap-2">
      <Button variant="secondary" className="flex-1" disabled={at === 0} onClick={() => turn(-1)}>Back</Button>
      <div className="flex shrink-0 gap-1.5 px-1" role="img" aria-label={`Page ${at + 1} of ${pages.length}`}>
        {pages.map((_, i) => (
          <span key={i} className={cx('h-2 rounded-pill transition-all', i === at ? 'w-5 bg-primary' : 'w-2 bg-line-strong')} />
        ))}
      </div>
      <Button className="flex-1" onClick={() => (last ? onClose?.() : turn(1))}>{last ? 'Got it' : 'Next'}</Button>
    </div>
  );
  const Demo = page?.demo;
  return (
    <SheetOrInline open={open} onClose={onClose} title={title} footer={footer}>
      {page && (
        <div key={at} className="ts-fade flex min-h-[300px] touch-pan-y flex-col gap-3" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (from.current = null)}>
          <h3 ref={heading} tabIndex={-1} className="font-display text-xl outline-none">{page.title}</h3>
          {Demo && (
            <div className="mx-auto flex h-[200px] w-full max-w-[328px] items-center justify-center overflow-hidden rounded-card bg-surface-2">
              <Demo />
            </div>
          )}
          <Body text={page.body} />
          {last && honourLine && <p className="rounded-control border border-line bg-surface-2 p-3 text-sm">{HONOUR_LINE}</p>}
          {last && tideLine && <p className="rounded-control border border-line bg-surface-2 p-3 text-sm">{TIDE_HONOUR_LINE}</p>}
          {last && onOurRules && <Button variant="ghost" className="self-start" onClick={onOurRules}>Our Rules</Button>}
        </div>
      )}
    </SheetOrInline>
  );
}

function Body({ text }: { text: string }): ReactElement {
  const blocks = rulesBlocks(text);
  const out: ReactElement[] = [];
  let items: ReactElement[] = [];
  const flush = (): void => {
    if (items.length) out.push(<ul key={`l${out.length}`} className="flex list-disc flex-col gap-1.5 pl-5">{items}</ul>);
    items = [];
  };
  blocks.forEach((b, i) => {
    const spans = b.spans.map((s, k) => (s.bold ? <strong key={k}>{s.text}</strong> : s.text));
    if (b.kind === 'li') items.push(<li key={i}>{spans}</li>);
    else {
      flush();
      out.push(<p key={i}>{spans}</p>);
    }
  });
  flush();
  return <div className="flex flex-col gap-3 leading-relaxed">{out}</div>;
}
