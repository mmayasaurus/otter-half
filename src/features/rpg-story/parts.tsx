// Small pieces every screen of a scene is made of.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode, RefObject } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { FrayMascot, NpcPortrait, RegionBackdrop } from '@/kits/rpg-art-world';
import type { NpcDef } from '@/kits/rpg-engine';
import { hash32 } from '@/kits/rpg-engine';
import { SceneFrame, TRAIT_LABEL, fmt, rpgSfx, useRpgUiPrefs } from '@/kits/rpg-ui';
import type { SceneChoice } from '@/kits/rpg-ui';
import { otherEnd } from './rules/pull';
import { PIPS } from './rules/outcome';
import { seatName } from './rules/walk';
import type { StepOf } from './rules/walk';
import { STRINGS } from './strings';
import { FRAY, seatIndex } from './types';
import type { CastHero, Id, MemberId, PullState, Seat } from './types';
import type { Scene } from './useScene';

export const t = (template: string, values: Record<string, string | number> = {}): string => fmt(template, values, { maxLen: 90 }); // labels are longer than names
/** The same line from a list on both phones and on every reading. */
export const pickLine = <T,>(list: readonly T[], key: string): T => list[hash32(key) % list.length]!;

/** nothing moves / everything at once / as written */
export function useCalm(): { calm: boolean; quick: boolean } {
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  return { calm: calm || quickReveals, quick: quickReveals };
}

/** Moves through `ms` one after another while `on`; a skip or a calm phone goes straight to the end. */
export function useStages(ms: readonly number[], on: boolean, instant: boolean): { stage: number; skip(): void } {
  const last = ms.length;
  const [stage, setStage] = useState(instant ? last : 0);
  useEffect(() => {
    if (!on || stage >= last) return undefined;
    if (instant) {
      setStage(last);
      return undefined;
    }
    const timer = setTimeout(() => setStage((s) => s + 1), ms[stage]);
    return () => clearTimeout(timer);
  }, [on, stage, last, instant, ms]);
  return { stage, skip: useCallback(() => setStage(last), [last]) };
}

// ----- people --------------------------------------------------------------------------------------------------------

export function HeroFace({ scene, hero, size = 44, ring }: { scene: Scene; hero: CastHero; size?: number; ring?: string }): JSX.Element {
  if (hero.id === FRAY) return <FrayMascot mood="holding" size={size} decorative still />;
  const look = scene.looks[hero.id];
  if (look) return <HeroPortrait look={look} size={size} {...(ring ? { ring } : {})} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-surface-2 font-display font-semibold" style={{ width: size, height: size }} aria-hidden="true">
      {Array.from(hero.name)[0]?.toUpperCase() ?? '·'}
    </span>
  );
}

interface Speaker { name: string; face: ReactNode; side: 'left' | 'right' }
export function speakerOf(scene: Scene, who: Id, looksAtYou = false): Speaker | null {
  const { cast, index } = scene;
  const opener: Seat = cast[1].id === scene.page.openedBy ? 'b' : 'a';
  const seats: Record<string, Seat> = { 'hero-a': 'a', 'hero-b': 'b', 'hero-p': opener, 'hero-q': opener === 'a' ? 'b' : 'a' };
  if (who === 'narrator') return null;
  const seat = seats[who];
  if (seat) {
    const hero = cast[seatIndex(seat)];
    return { name: seatName(cast, seat), side: hero.id === scene.me ? 'right' : 'left', face: <HeroFace scene={scene} hero={hero} size={68} /> };
  }
  if (who === 'both') {
    return {
      name: t('{a} and {b}', { a: seatName(cast, 'a'), b: seatName(cast, 'b') }), side: 'left',
      face: <span className="flex items-center -space-x-3">{cast.map((h) => <HeroFace key={h.id} scene={scene} hero={h} size={40} />)}</span>,
    };
  }
  if (who === FRAY) return { name: 'Fray', side: 'left', face: <FrayMascot mood="bouncy" size={64} decorative /> };
  const npc = index.get<NpcDef>('npc', who);
  if (who === 'kettle' && !npc) return { name: STRINGS.kettle, side: 'left', face: <span className="text-3xl" aria-hidden="true">🫖</span> };
  // the goose never looks at anybody
  const looks = looksAtYou && npc?.species !== 'goose' && !who.includes('goose');
  return {
    name: npc?.name ?? (who === 'dabble' ? STRINGS.dabble : STRINGS.somebody), side: 'left',
    face: <NpcPortrait npcId={npc?.art ?? who} size={68} regionId={scene.page.regionId} expression={looks ? 'pleased' : 'plain'} decorative />,
  };
}

// ----- the frame -----------------------------------------------------------------------------------------------------

export interface LineLike { key: string; who: Id; text: string; spotlight?: Seat }

/** One line with its speaker and backdrop; decisions put their panel under it. */
export function LineFrame({ scene, line, choices, onChoice, onNext, children }: {
  scene: Scene; line: LineLike | null; choices?: SceneChoice[]; onChoice?(id: Id): void; onNext?(): void; children?: ReactNode;
}): JSX.Element {
  const [taps, setTaps] = useState({ key: '', n: 0 });
  const who = line?.who ?? 'narrator';
  const speaker = speakerOf(scene, who, taps.key === line?.key && taps.n >= 3);
  const lit = line?.spotlight ? scene.cast[seatIndex(line.spotlight)] : null;
  return (
    <SceneFrame
      regionId={scene.page.regionId} text={line?.text ?? ''} textKey={line?.key ?? 'none'}
      backdrop={<div className="story-view"><RegionBackdrop regionId={scene.page.regionId} variant="scene" decorative /></div>}
      {...(speaker ? {
        speaker: { name: speaker.name }, side: speaker.side,
        portrait: <span className="grid size-full place-items-center" onClick={() => setTaps((x) => ({ key: line!.key, n: x.key === line!.key ? x.n + 1 : 1 }))}>{speaker.face}</span>,
      } : {})}
      {...(choices ? { choices } : {})} {...(onChoice ? { onChoice } : {})} {...(onNext ? { onNext } : {})}
    >
      {lit && <p className="flex items-center gap-2 text-sm font-semibold text-ink-2"><HeroFace scene={scene} hero={lit} size={28} />{lit.name}</p>}
      {children}
    </SceneFrame>
  );
}

// ----- chips and notes -----------------------------------------------------------------------------------------------

export function Note({ text }: { text: string | null }): JSX.Element | null {
  return text ? <p role="status" className="story-rise rounded-card bg-surface-2 px-3 py-2 text-center text-sm font-semibold text-ink-2">{text}</p> : null;
}

export function PartnerChip({ scene, deciding }: { scene: Scene; deciding: 'here' | 'reading' | 'deciding' }): JSX.Element | null {
  if (!scene.partnerIn) return null;
  const hero = scene.cast.find((h) => h.id === scene.partner);
  return (
    <span className="inline-flex min-h-7 items-center gap-1.5 rounded-pill bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-xs font-bold" role="status" data-testid="partner-chip">
      {hero && <HeroFace scene={scene} hero={hero} size={24} />}{t(STRINGS[deciding], { partner: scene.partnerName })}
    </span>
  );
}

/** A small brass weathervane that knows whose turn it is. */
export function Vane({ size = 22, angle = 0, className }: { size?: number; angle?: number; className?: string }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={cx('shrink-0', className)}>
      <path d="M12 10v11M8 21h8" stroke="var(--oh-ink)" strokeWidth="2" strokeLinecap="round" fill="none" />
      <g className="story-vane" style={{ transform: `rotate(${angle}deg)`, transformOrigin: '12px 8px' }}>
        <path d="M2 8h15" stroke="var(--oh-pearl)" strokeWidth="3" strokeLinecap="round" />
        <path d="M15 3l7 5-7 5z" fill="var(--oh-pearl)" stroke="var(--oh-ink)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M2 5l4 3-4 3" fill="none" stroke="var(--oh-ink)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <circle cx="12" cy="8" r="2" fill="var(--oh-ink)" />
    </svg>
  );
}

export function SwayChip({ scene, holder }: { scene: Scene; holder: MemberId | null }): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [squeaks, setSqueaks] = useState(0);
  if (holder === null) return null;
  const mine = holder === scene.me;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button" aria-expanded={open} data-testid="sway-chip" className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-pearl-soft px-3.5 text-sm font-bold"
        onClick={() => {
          setOpen((v) => !v);
          setSqueaks((n) => n + 1);
          sfx.tone(1240, 0.07, { type: 'triangle', volume: 0.16 });
        }}
      >
        <span key={squeaks} className={squeaks > 0 ? 'story-squeak inline-flex' : 'inline-flex'}><Vane angle={mine ? 0 : 180} /></span>
        {mine ? STRINGS.swayMine : t(STRINGS.swayTheirs, { partner: scene.nameOf(holder) })}
      </button>
      {open && <p className="story-rise text-sm leading-snug text-ink-2">{STRINGS.swayMeaning}</p>}
    </div>
  );
}

const PIP_COLOR = { tether: 'var(--oh-accent)', paws: 'var(--oh-primary)', grit: 'var(--oh-pearl)' } as const;
export function PipsRow({ scene }: { scene: Scene }): JSX.Element | null {
  const { pips } = scene;
  if (!pips) return null;
  const rows = [
    { k: 'tether' as const, what: STRINGS.tether, n: pips.tether, max: PIPS.tether },
    { k: 'paws' as const, what: STRINGS.paws, n: pips.paws, max: Math.max(pips.paws, scene.pawsMax) },
    { k: 'grit' as const, what: STRINGS.gritPips, n: pips.grit, max: PIPS.grit },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="pips">
      {rows.map((r) => (
        <span key={r.k} role="img" aria-label={t(STRINGS.pipsOf, { what: r.what, n: r.n, max: r.max })} className="inline-flex items-center gap-1 text-xs font-bold text-ink-2">
          {r.what}
          <span className="inline-flex gap-0.5" aria-hidden="true">
            {Array.from({ length: r.max }, (_, i) => (
              <span key={i} className={cx('size-2.5 rounded-full', i < r.n && 'story-slip')} style={{ background: i < r.n ? PIP_COLOR[r.k] : 'transparent', boxShadow: `inset 0 0 0 1.5px ${i < r.n ? PIP_COLOR[r.k] : 'var(--oh-line-strong)'}` }} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

// ----- decisions as cards --------------------------------------------------------------------------------------------

export const traitOf = (scene: Scene, step: StepOf<'check'>): string =>
  t('{hero} · {trait} {n}', { hero: scene.nameOf(step.mark.hero), trait: TRAIT_LABEL[step.trait], n: step.mark.trait });

/** One sentence for a decision that has been made. */
export function decisionLine(scene: Scene, step: StepOf<'choice'> | StepOf<'cross'>): string {
  if (step.k === 'choice') return t(STRINGS.chosen, { name: scene.nameOf(step.mark.by), label: step.mark.label });
  const { plays, labels, picks, how } = step.mark;
  const name = scene.nameOf(Object.keys(picks).sort().find((id) => picks[id] === plays) ?? '');
  return t(STRINGS.settledBy[how], { label: labels[plays] ?? plays, name });
}

export function DecisionCard({ scene, step }: { scene: Scene; step: StepOf<'choice'> | StepOf<'cross'> }): JSX.Element {
  const picks = step.k === 'cross' ? Object.entries(step.mark.picks) : [];
  return (
    <div className="flex flex-col gap-1.5 rounded-card bg-primary-soft px-4 py-3">
      <p className="leading-snug font-bold wrap-anywhere">{decisionLine(scene, step)}</p>
      {picks.length > 1 && picks.map(([id, pick]) => (
        <p key={id} className="flex items-center gap-2 text-sm leading-snug wrap-anywhere">
          {(() => { const h = scene.cast.find((c) => c.id === id); return h ? <HeroFace scene={scene} hero={h} size={24} /> : null; })()}
          <span>{t(STRINGS.said, { name: scene.nameOf(id), label: step.k === 'cross' ? step.mark.labels[pick] ?? pick : '' })}</span>
        </p>
      ))}
    </div>
  );
}

/** The rope belongs to seat `a` on the left whoever holds which end, so the picture is the same on both phones. */
export const endName = (scene: Scene, pull: PullState, end: 0 | 1): string => {
  const it = pull.ends[end];
  if (it.by === undefined) return STRINGS.freeEnd;
  return it.by === FRAY ? 'Fray' : it.by === scene.me ? STRINGS.yourEnd : t(STRINGS.theirEnd, { partner: scene.nameOf(it.by) });
};
export { otherEnd };

/** What just happened comes into view by itself on a small phone, as far as it has to. */
export function useIntoView<T extends HTMLElement>(when: boolean): RefObject<T | null> {
  const ref = useRef<T>(null);
  const { calm } = useCalm();
  useEffect(() => {
    if (!when) return undefined;
    // a moment later, when the button that comes with it is there as well
    const timer = setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }), 80);
    return () => clearTimeout(timer);
  }, [when, calm]);
  return ref;
}

export const settleHonk = (): void => {
  // a slow slide and one polite honk
  sfx.tone(392, 0.16, { type: 'sine', volume: 0.25 });
  sfx.tone(311, 0.2, { type: 'sine', volume: 0.25, delay: 0.14 });
  sfx.tone(196, 0.22, { type: 'sawtooth', volume: 0.1, delay: 0.42 });
  haptics.light();
};
export { rpgSfx };
