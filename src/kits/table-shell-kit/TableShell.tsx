// The frame of a match (spec 4.5): header, chips, banner, the measured View area, the caption strip, the footer,
// one polite live region, and a layer for the result card.
import { createContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import type { TableSession } from '@/kits/table-core-kit';
import { Badge, Menu, Screen, cx } from '@/core/ui';
import { useStill } from './small/useStill';
import type { MenuItem } from './types';
import './shell.css';

/** Where a ResultCard rises from. Null outside a TableShell: the card is then drawn inline. */
export const OverlayContext = createContext<HTMLElement | null>(null);

const DEFAULT_MIN_VIEW = 328;
const CHIP_ROW = 24;
const CHIPS_SHOWN = 2;
const LOG_SHOWN = 4;

export interface TableShellProps {
  session: TableSession<any, any, any>;
  title: string;
  chips?: string[];
  menu?: MenuItem[];
  footer?: ReactNode;
  children: ReactNode;
  banner?: ReactNode;
  caption?: ReactNode;
  onBack?(): void;
  /** Chips that are elements: stake, series, head start. */
  extraChips?: ReactNode;
  /** `layout.minViewPx`. Below it the chip row goes first, then the caption floats over the board. */
  minViewPx?: number;
  /** Lines for the live region, newest last: `play.logLines`. */
  log?: string[];
  /** Drawn over the bottom of the View area (a postcard). */
  floating?: ReactNode;
  /** The footer brings its own caption (Catch-up): no strip. */
  hideCaption?: boolean;
  onViewTap?(): void;
  viewBusy?: boolean;
}

export function TableShell(p: TableShellProps): ReactElement {
  const area = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [tight, setTight] = useState(false);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const still = useStill();
  const least = p.minViewPx ?? DEFAULT_MIN_VIEW;
  const [allChips, setAllChips] = useState(false);
  const chips = p.chips ?? [];
  const hasChips = chips.length > 0 || Boolean(p.extraChips);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const h = Math.floor(entry?.contentRect.height ?? 0);
      if (h > 0) setHeight(h);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // with the chip row away the view is CHIP_ROW taller: bring it back only when it would still fit
  useLayoutEffect(() => {
    if (height > 0) setTight((was) => (was ? height - CHIP_ROW < least : height < least));
  }, [height, least]);

  const floatCaption = tight && height > 0 && height < least;
  const visible = allChips ? chips : chips.slice(0, CHIPS_SHOWN);
  const style = { '--table-view-h': height ? `${height}px` : '100%' } as CSSProperties;
  const menu = p.menu ?? [];
  const log = p.log ?? [];
  const caption = !p.hideCaption && (
    // the strip keeps its 28 px: a second line grows up over the edge of the board instead of pushing it
    <div className={cx('h-7 shrink-0', floatCaption ? 'pointer-events-none absolute inset-x-0 bottom-0 z-10' : 'relative z-10')}>
      <div className={cx('pointer-events-none absolute inset-x-0 bottom-0 flex min-h-7 items-center gap-1 px-3 text-sm [&_button]:pointer-events-auto', floatCaption ? 'bg-surface/90' : 'bg-bg/90')} data-caption>
        {p.caption}
      </div>
    </div>
  );
  return (
    <Screen
      title={p.title} back={p.onBack ?? true} scroll={false} padded={false}
      actions={menu.length > 0 && <Menu label="Game menu" items={menu.map(({ id: _id, icon, ...item }) => ({ ...item, icon: icon as never }))} />}
    >
      <OverlayContext value={layer}>
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden" data-still={still || undefined} data-table-shell>
        {hasChips && !tight && (
          <div className="flex h-6 shrink-0 items-center gap-1.5 overflow-x-auto px-4 text-xs whitespace-nowrap scrollbar-none" data-chips>
            {visible.map((chip, i) => <Badge key={`${i}${chip}`} variant="outline">{chip}</Badge>)}
            {chips.length > visible.length && (
              <button type="button" className="relative rounded-pill bg-surface-2 px-2 text-xs font-bold after:absolute after:-inset-3" aria-label={`Show ${chips.length - visible.length} more rules`} onClick={() => setAllChips(true)}>
                +{chips.length - visible.length}
              </button>
            )}
            {p.extraChips}
          </div>
        )}
        {p.banner}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={area} className="ts-rise flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden" style={style} tabIndex={-1}
            aria-busy={p.viewBusy || undefined} data-table-view onClickCapture={p.onViewTap}
          >
            {p.children}
          </div>
          {p.floating && <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center">{p.floating}</div>}
          {floatCaption && caption}
        </div>
        {!floatCaption && caption}
        <div className="shrink-0">{p.footer}</div>
        <div role="log" aria-live="polite" className="sr-only" data-log>
          {log.slice(-LOG_SHOWN).map((line, i) => <p key={log.length - Math.min(LOG_SHOWN, log.length) + i}>{line}</p>)}
        </div>
        <div ref={setLayer} />
      </div>
      </OverlayContext>
    </Screen>
  );
}
