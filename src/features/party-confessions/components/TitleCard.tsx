// The plaque an otter earns when both of you name the same one (spec 3.5). It drops in and swings once.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { OtterMood, Who as Person } from '@/kits/party-stage-kit';
import type { MemberId } from '@/kits/party-play-kit';
import { RibbonGlyph, Ropes } from './glyphs';

export function holdersOf(holder: MemberId | 'both', people: readonly [Person, Person]): Person[] {
  return holder === 'both' ? [...people] : people.filter((p) => p.id === holder);
}
/** Falls back to words when a holder is no longer one of the two. */
export const holderNames = (holders: readonly Person[]): string => holders.map((h) => h.name).join(' & ') || 'An otter';

export interface TitleCardProps {
  holders: readonly Person[]; text: string; footnote?: ReactNode;
  size?: 'row' | 'card' | 'plaque';
  mood?: OtterMood;
  /** 'drop' for a brand-new title, 'glint' for one that is held again. */
  entrance?: 'drop' | 'glint';
  announce?: boolean;
  onOpen?: () => void;
}

export function TitleCard(p: TitleCardProps) {
  const reduced = useReducedMotion();
  const size = p.size ?? 'card';
  const names = holderNames(p.holders);
  const { entrance } = p;
  const rang = useRef(false);
  useEffect(() => {
    if (!entrance || rang.current) return;
    rang.current = true;
    if (entrance === 'drop') sfx.play('success');
  }, [entrance]);

  // Filled in after mounting: screen readers only read what changes inside a live region.
  const [spoken, setSpoken] = useState('');
  const { announce, text } = p;
  const shared = p.holders.length > 1;
  useEffect(() => { if (announce) setSpoken(shared ? `${names} share the title: ${text}` : `${names} earns the title: ${text}`); }, [announce, shared, names, text]);

  if (size === 'row') {
    return (
      <button type="button" onClick={p.onOpen} data-title-card="row"
        className="flex min-h-14 w-full items-center gap-3 rounded-[1rem] border-2 border-shell/40 bg-shell-soft px-3 py-2 text-left text-ink">
        <span aria-hidden="true" className="flex flex-none">{p.holders.map((h, i) => <span key={h.id} className={i > 0 ? '-ml-3' : ''}><PartnerOtter who={h} size={32} silent /></span>)}</span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block font-display font-semibold [overflow-wrap:anywhere]">{p.text}</span>
          <span className="block text-[0.8125rem] text-ink-2">{names}{p.footnote ? <> · {p.footnote}</> : null}</span>
        </span>
        {p.onOpen ? <ChevronRight size={18} aria-hidden="true" className="flex-none text-ink-3" /> : null}
      </button>
    );
  }

  const big = size === 'plaque';
  return (
    <motion.section data-title-card={size} className="flex flex-col items-center" style={{ transformOrigin: '50% 0%' }}
      initial={!entrance ? false : reduced || entrance === 'glint' ? { opacity: 0 } : { opacity: 0, y: -70, rotate: 6 }}
      animate={entrance === 'drop' && !reduced ? { opacity: 1, y: 0, rotate: [6, -4, 2, 0] } : { opacity: 1 }}
      transition={{ duration: reduced || entrance === 'glint' ? 0.25 : 0.5, ease: 'easeOut' }}>
      <Ropes className="-mb-0.5 text-shell" />
      <div className={cx('psk-driftwood relative w-full overflow-hidden rounded-card border-[3px] border-shell/50 bg-shell-soft text-center text-ink shadow-card', big ? 'px-5 pb-6 pt-5' : 'px-4 pb-4 pt-3.5')}>
        <motion.span className="absolute left-3 top-0 text-accent" style={{ transformOrigin: '50% 0%' }}
          initial={entrance === 'drop' && !reduced ? { scaleY: 0 } : false} animate={{ scaleY: 1 }} transition={{ delay: 0.35, duration: 0.3 }}>
          <RibbonGlyph size={big ? 46 : 36} />
        </motion.span>
        {entrance === 'glint' && !reduced ? (
          <motion.span aria-hidden="true" className="absolute inset-y-0 left-0 w-16 -skew-x-12 bg-surface/50" initial={{ x: -90 }} animate={{ x: 460 }} transition={{ duration: 0.9, delay: 0.15 }} />
        ) : null}
        <span aria-hidden="true" className="flex justify-center">
          {p.holders.map((h, i) => <span key={h.id} className={i > 0 ? '-ml-3' : ''}><PartnerOtter who={h} size={big ? 80 : 52} mood={p.mood} silent /></span>)}
        </span>
        <p className="mt-1.5 text-[0.9375rem] font-bold text-ink-2 [overflow-wrap:anywhere]">{names}</p>
        <h2 className={cx('mt-0.5 font-display font-semibold leading-tight [overflow-wrap:anywhere]', big ? 'text-[1.75rem]' : 'text-[1.375rem]')}>{p.text}</h2>
        {p.footnote ? <p className="mt-2 text-[0.8125rem] font-bold text-ink-2">{p.footnote}</p> : null}
        {announce ? <p role="status" className="psk-sr-only">{spoken}</p> : null}
      </div>
    </motion.section>
  );
}
