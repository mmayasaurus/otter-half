// Small pieces shared by the screens: letters, pips, chips, stars, and the four ways a cast can be out of reach.
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, Heart, KeyRound, Lock, PartyPopper, Quote, Sandwich, Sofa, Compass, Star } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Badge, Button, EmptyState, Screen, Skeleton, cx } from '@/core/ui';
import { HowToSheet, LetterTile, OwnerBadge } from '@/kits/word-play-kit';
import { t } from '../data/strings';
import type { Clock, PackId, Style } from '../types';
import type { CastState, CastView, RoundView } from '../store';

export const PACK_ICON: Readonly<Record<PackId, LucideIcon>> = {
  everyday: KeyRound, food: Sandwich, out: Compass, cozy: Sofa, silly: PartyPopper, words: Quote, us: Heart,
};

export const StyleBadge = ({ style }: { style: Style }) => (
  <Badge icon={style === 'clash' ? '💥' : '🫧'} tone={style === 'clash' ? 'accent' : 'good'}>{t(`style.${style}`)}</Badge>
);
export const clockLabel = (secs: Clock): string => t(`clock.${secs}`);

/** The round's pebble: a wave while it is face down, turning over to the letter. */
export function LetterPebble({ letter, faceUp, px = 56, flip = false }: { letter: string; faceUp: boolean; px?: number; flip?: boolean }) {
  const still = useReducedMotion();
  return (
    <motion.span
      key={faceUp ? 'up' : 'down'}
      className="relative grid flex-none"
      style={{ width: px, height: px }}
      data-letter={faceUp ? letter : undefined}
      initial={flip && faceUp ? (still ? { opacity: 0 } : { rotateY: 90, scale: 0.9 }) : false}
      animate={still ? { opacity: 1 } : { rotateY: 0, scale: 1 }}
      transition={{ duration: 0.32, ease: 'easeOut' }}
    >
      <LetterTile letter={faceUp ? letter : ''} size="fill" index={letter.charCodeAt(0) % 4} label={faceUp ? `Letter ${letter.toUpperCase()}` : 'Letter, face down'} />
      {!faceUp && (
        <svg viewBox="0 0 40 40" className="pointer-events-none absolute inset-0 text-tone" aria-hidden="true">
          <path d="M9 17q3.7-4 7.3 0t7.3 0 7.3 0M9 24q3.7-4 7.3 0t7.3 0 7.3 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}
    </motion.span>
  );
}

export type NetState = 'empty' | 'sealed' | 'revealed' | 'final';
export const NET_WORD: Readonly<Record<NetState, string>> = { empty: 'to play', sealed: 'sealed', revealed: 'open', final: 'final' };
/** What may be told about one partner's half of a round: never that they are in the middle of it. */
export function netState(view: RoundView, member: string): NetState {
  if (view.phase === 'final') return 'final';
  if (view.score) return 'revealed';
  return view.facts.sides[member]!.played ? 'sealed' : 'empty';
}

const PIP: Readonly<Record<NetState, { icon: LucideIcon | null; look: string }>> = {
  empty: { icon: null, look: 'border-dashed border-ink-3' },
  sealed: { icon: Lock, look: 'border-tone bg-tone-soft text-tone' },
  revealed: { icon: Eye, look: 'border-tone bg-surface text-tone' },
  final: { icon: Check, look: 'border-tone bg-tone text-tone-ink' },
};
export function NetPip({ state }: { state: NetState }) {
  const { icon: Icon, look } = PIP[state];
  return (
    <span className={cx('grid h-6 w-9 place-items-center rounded-pill border-2', look)}>
      {Icon && <Icon size={13} strokeWidth={3} aria-hidden="true" />}
    </span>
  );
}

/** Two rows of three: how far each of us is, round by round. */
export function RoundPips({ cast }: { cast: CastView }) {
  const row = (member: Member) => {
    const states = cast.rounds.map((view) => netState(view, member.id));
    return (
      <div key={member.id} className="flex items-center gap-1.5">
        <span className="sr-only">{`${member.name}: ${states.map((s, i) => `round ${i + 1} ${NET_WORD[s]}`).join(', ')}`}</span>
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <OwnerBadge owner={member.id} size="sm" />
          {states.map((state, i) => <NetPip key={i} state={state} />)}
        </span>
      </div>
    );
  };
  return <div className="flex flex-col gap-1.5">{[cast.me, cast.partner].map(row)}</div>;
}

export function StarButton({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const still = useReducedMotion();
  return (
    <button
      ref={ref} type="button" aria-pressed={on} aria-label={label}
      className={cx('grid size-11 flex-none place-items-center rounded-pill', on ? 'text-shell' : 'text-ink-3')}
      onClick={() => {
        haptics.tap();
        if (onToggle()) {
          sfx.play('pop', { pitch: 1.2 });
          floatText(t('keeper.kept'), ref.current, { color: 'var(--oh-shell)' });
        } else sfx.play('tap');
      }}
    >
      <motion.span key={String(on)} initial={still ? false : { scale: 0.6, rotate: on ? -40 : 0 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
        <Star size={21} strokeWidth={2.4} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      </motion.span>
    </button>
  );
}

export function LoadingScreen({ title = 'Quick Catch' }: { title?: string }) {
  return <Screen title={title}><Skeleton lines={5} /></Screen>;
}

/** What to show in place of a cast that cannot be shown. */
export function CastOutOfReach({ status }: { status: Exclude<CastState['status'], 'ready'> }) {
  const nav = useNav();
  if (status === 'loading') return <LoadingScreen />;
  const [key, icon] = ({ missing: ['gone', '🌫️'], newer: ['newer', '🛰️'], dropped: ['dropped', '🍃'] } as const)[status];
  return (
    <Screen title="Quick Catch">
      <EmptyState icon={icon} title={t(`${key}.title`)} body={t(`${key}.body`)} action={<Button onClick={() => nav.go('/', { replace: true })}>{t('gone.back')}</Button>} />
    </Screen>
  );
}

const Tiles = ({ letters }: { letters: string }) => (
  <span className="flex gap-1.5">{[...letters].map((letter, i) => <LetterTile key={i} letter={letter} size="sm" index={i} />)}</span>
);
const Scrap = ({ children, tilt = false }: { children: ReactNode; tilt?: boolean }) => (
  <span className={cx('rounded-control border border-line bg-surface px-3 py-1.5 font-display font-bold text-ink', tilt && 'rotate-3')}>{children}</span>
);

export function HowTo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const line = 'flex flex-wrap items-center gap-2 py-1';
  return (
    <HowToSheet
      title="How Quick Catch works" open={open} onClose={onClose}
      steps={[
        { text: t('howto.1'), art: <span className={line}><Tiles letters="b" /><Scrap>the Big bang</Scrap></span> },
        { text: t('howto.2'), art: <span className={line}><NetPip state="sealed" /><NetPip state="empty" /></span> },
        { text: t('howto.3'), art: <span className={line}><Scrap>Biscuit crumbs</Scrap><Badge tone="good" icon={Check}>{t('verdict.accept')}</Badge><Badge tone="warn" icon="🤨">{t('verdict.really')}</Badge></span> },
        { text: t('howto.4'), art: <span className={line}><Scrap tilt>Bus pass</Scrap><Badge tone="accent" icon="🚩">{t('appeal.flag')}</Badge></span> },
        { text: t('howto.5'), art: <span className={line}><StyleBadge style="clash" /><StyleBadge style="net" /></span> },
      ]}
    />
  );
}
