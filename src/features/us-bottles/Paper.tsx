// A sheet of letter paper, a paper swatch, and small shared pieces used by several screens.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Tabs, cx, formatDay } from '@/core/ui';
import { useNav } from '@/core/nav';
import { Sticker } from '@/kits/us-common-kit';
import type { PaperId } from './model';
import { paperOf } from './papers';
import './bottles.css';

const PAD: Partial<Record<PaperId, string>> = {
  'kelp-lines': '1.75rem 16px 1.75rem 42px',
  'night-cove': '62px 20px 24px',
  postcard: '100px 18px 22px',
  napkin: '28px 24px 30px',
};

export function PaperSheet({ paper, children, fade, roomy, className, style }: {
  paper: PaperId | undefined; children: ReactNode; fade?: boolean; roomy?: boolean; className?: string; style?: CSSProperties;
}): ReactElement {
  const p = paperOf(paper);
  return (
    <div className={cx('ub-paper', fade && 'ub-paper--in', className)} data-paper={p.id} data-font={p.font}
      style={{
        background: `${p.background}, ${p.base}`, color: p.ink, lineHeight: p.lineHeight, padding: PAD[p.id] ?? '22px 20px 24px',
        minHeight: roomy ? '15rem' : undefined, ['--ub-ink-soft' as string]: p.inkSoft, ...style,
      }}>
      {children}
    </div>
  );
}

/** A little square of the paper with the sticker on it. */
export function Swatch({ paper, sticker, size = 44 }: { paper: PaperId | undefined; sticker?: string | null; size?: number }): ReactElement {
  const p = paperOf(paper);
  return (
    <span aria-hidden="true" className="ub-paper grid shrink-0 place-items-center overflow-hidden" style={{ background: `${p.background}, ${p.base}`, color: p.ink, width: size, height: size }}>
      {sticker ? <Sticker id={sticker} size={Math.round(size * 0.72)} /> : <span className="font-display text-lg leading-none">Aa</span>}
    </span>
  );
}

const TABS = [{ value: '/', label: 'Bay' }, { value: '/sent', label: 'From me' }, { value: '/tin', label: 'Letter tin' }] as const;
export function MainTabs({ value }: { value: '/' | '/sent' | '/tin' }): ReactElement {
  const nav = useNav();
  return <Tabs label="Bottle Notes" tabs={TABS} value={value} onChange={(to) => nav.go(to, { replace: true })} fit />;
}

/** "today", "tomorrow", "on Monday", "on Feb 14". For the middle of a sentence. */
export function onDay(when: string | number): string {
  const d = formatDay(when);
  return /^(Today|Tomorrow|Yesterday)$/.test(d) ? d.toLowerCase() : `on ${d}`;
}
/** The same without "on": "until Monday". */
export const dayWord = (when: string | number): string => onDay(when).replace(/^on /, '');
