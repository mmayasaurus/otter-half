// Ownership by shape as well as colour (spec 4.2): mine is solid, yours is a ring, ours is split in both colours.
import type { CSSProperties, ReactElement } from 'react';
import { whoColor } from '@/kits/us-common-kit';
import type { Bar } from '../logic/month';
import type { Who } from '../model';
import { useCalendar } from '../data/hooks';

/** A wrapped surprise: a small ribbon knot. */
export function Knot({ size = 11 }: { size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 text-accent">
      <path d="M6 5.6C4.6 2.4 1.2 1.9 1.3 4.2 1.4 6 4 6.3 6 5.6Zm0 0C7.4 2.4 10.8 1.9 10.7 4.2 10.6 6 8 6.3 6 5.6Z" fill="currentColor" stroke="var(--oh-ink)" strokeWidth="0.8" />
      <path d="M5.6 6.2 3.8 10.6M6.4 6.2 8.2 10.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function OwnerMark({ who, wrapped = false, size = 8 }: { who: Who; wrapped?: boolean; size?: number }): ReactElement {
  const { me, partner } = useCalendar();
  if (wrapped) return <Knot size={size + 3} />;
  const box: CSSProperties = { width: size, height: size };
  if (who === 'both' && partner) {
    box.background = `linear-gradient(90deg, ${me.color} 50%, ${partner.color} 50%)`;
  } else if (who === me.id || who === 'both') box.background = me.color;
  else {
    box.border = `${Math.max(2, Math.round(size / 4))}px solid ${whoColor(who)}`;
    box.background = 'var(--oh-surface)';
  }
  return <span aria-hidden="true" className="inline-block shrink-0 rounded-pill" data-mark={who === me.id ? 'mine' : who === 'both' ? 'ours' : 'yours'} style={box} />;
}

/** One day's piece of a bar; rounded only where the plan really starts or ends. */
export function BarPiece({ bar }: { bar: Bar | null }): ReactElement {
  const { me, partner } = useCalendar();
  if (!bar) return <span aria-hidden="true" className="block h-1" />;
  const style: CSSProperties = {
    marginLeft: bar.startsHere ? 3 : -1, marginRight: bar.endsHere ? 3 : -1,
    borderTopLeftRadius: bar.startsHere ? 4 : 0, borderBottomLeftRadius: bar.startsHere ? 4 : 0,
    borderTopRightRadius: bar.endsHere ? 4 : 0, borderBottomRightRadius: bar.endsHere ? 4 : 0,
  };
  if (bar.wrapped) style.background = 'repeating-linear-gradient(90deg, var(--oh-accent) 0 5px, transparent 5px 8px)';
  else if (bar.who === 'both' && partner) style.background = `linear-gradient(180deg, ${me.color} 50%, ${partner.color} 50%)`;
  else if (bar.who === me.id || bar.who === 'both') style.background = me.color;
  else {
    const line = `1.5px solid ${whoColor(bar.who)}`;
    Object.assign(style, { borderTop: line, borderBottom: line, borderLeft: bar.startsHere ? line : undefined, borderRight: bar.endsHere ? line : undefined });
  }
  return <span aria-hidden="true" data-bar={bar.key} className="relative z-1 block h-1" style={style} />;
}
