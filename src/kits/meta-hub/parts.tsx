// The pieces the Compass pages are made of. Each one works on its own and draws nothing when it has nothing to say.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Sailboat } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { usePref, setPref } from '@/core/prefs';
import { useMe, usePartner } from '@/core/sdk';
import { Button, Card, Chip, OtterAvatar, Section, SegmentedControl, Sheet, cx } from '@/core/ui';
import { Compass, FeatureIcon } from './art';
import { FeatureTile, type FeatureTileProps } from './FeatureTile';
import { InviteControl } from './InviteControl';
import { noteSurpriseTaken } from './data';
import { offeredChips } from './filter';
import { useVisible } from './features';
import { useWhenGone } from './gone';
import { openFeature } from './open';
import { useWaitingTurns } from './ports';
import { useAtSea } from './sea';
import { CHIP_LABELS, CHIP_ORDER } from './shelves';
import { SURPRISE_PREF, readSurprise, useDaySeed, useFeatures, useHubMe, usePartnerHere, useRecents, useSuggestions } from './stores';
import { t } from './strings';
import { firstPick, surprisePick, surprisePool } from './suggest';
import type { FeatureFilter, FilterChip, HubFeature, Pillar } from './types';

// ---- rows and grids of tiles -----------------------------------------------------------------------------

function Rise({ index, children, className }: { index: number; children: ReactNode; className?: string }): ReactElement {
  const reduced = useReducedMotion();
  const still = reduced || index >= 8;
  return (
    <motion.li className={className} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, delay: still ? 0 : index * 0.02 }}>
      {children}
    </motion.li>
  );
}

/** Two columns on a phone; one when the text is large. */
export function TileGrid({ ids, onPress }: { ids: readonly string[]; onPress?: FeatureTileProps['onPress'] }): ReactElement {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
      {ids.map((id, i) => (
        <Rise key={id} index={i} className="min-w-0">
          <FeatureTile id={id} onPress={onPress} />
        </Rise>
      ))}
    </ul>
  );
}

export function TileRow({ ids, size, label }: { ids: readonly string[]; size: 'sm' | 'md'; label: string }): ReactElement {
  return (
    <ul aria-label={label} className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1.5">
      {ids.map((id, i) => (
        <Rise key={id} index={i} className={cx('shrink-0 snap-start', size === 'sm' ? 'w-[5.25rem]' : 'w-[max(8.5rem,calc((100vw_-_44px)/2))] max-w-[12rem]')}>
          <FeatureTile id={id} size={size} />
        </Rise>
      ))}
    </ul>
  );
}

/** A shelf: a row you can slide, or everything at once. Two or fewer need no row. */
export function Shelf({ title, blurb, ids }: { title: string; blurb?: string; ids: readonly string[] }): ReactElement {
  const [all, setAll] = useState(false);
  const many = ids.length > 2;
  return (
    <Section
      title={title} description={blurb}
      action={
        many && (
          <Button variant="ghost" size="sm" aria-expanded={all} aria-label={all ? t('link.fewer.aria', { shelf: title }) : t('link.all.aria', { n: ids.length, shelf: title })} onClick={() => setAll(!all)}>
            {all ? t('link.fewer') : t('link.all', { n: ids.length })}
          </Button>
        )
      }
    >
      {all || !many ? <TileGrid ids={ids} /> : <TileRow ids={ids} size="md" label={title} />}
    </Section>
  );
}

// ---- filter chips ----------------------------------------------------------------------------------------

export function FilterChips({ value, onChange, within }: { value: FilterChip[]; onChange(v: FilterChip[]): void; within?: Pillar }): ReactElement | null {
  const { features } = useVisible();
  const atSea = useAtSea();
  const offered = offeredChips(features, within, value, !atSea);
  if (offered.length === 0) return null;
  return (
    <div role="group" aria-label={t('filter.label')} className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {offered.map((chip) => {
        const on = value.includes(chip);
        return (
          <Chip key={chip} selected={on} className="shrink-0" onClick={() => onChange(CHIP_ORDER.filter((c) => (c === chip ? !on : value.includes(c))))}>
            {CHIP_LABELS[chip]}
          </Chip>
        );
      })}
    </div>
  );
}

// ---- at sea ----------------------------------------------------------------------------------------------

export function SeaBanner({ within, only, onOnly }: { within?: Pillar; only: boolean; onOnly: (on: boolean) => void }): ReactElement | null {
  const atSea = useAtSea();
  const n = useFeatures({ pillar: within, chips: ['sea'] }).length;
  if (!atSea) return null;
  return (
    <Card variant="flat" tone="cove" role="status">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="flex min-w-0 flex-1 basis-44 items-center gap-2 text-[0.95rem] font-bold text-ink">
          <Sailboat size={20} aria-hidden="true" className="shrink-0" /> {t('sea.banner', { n })}
        </p>
        <Button size="sm" variant="secondary" aria-pressed={only} onClick={() => onOnly(!only)}>
          {only ? t('sea.all') : t('sea.only')}
        </Button>
      </div>
    </Card>
  );
}

// ---- your turn -------------------------------------------------------------------------------------------

/** Moves that are mine to make, by feature. */
export function YourTurnStrip({ pillar, max = 3 }: { pillar?: Pillar; max?: number }): ReactElement | null {
  const { features } = useVisible();
  const turns = useWaitingTurns().flatMap((w) => {
    const feature = features.find((f) => f.id === w.featureId && (!pillar || f.pillar === pillar));
    return feature ? [{ ...w, feature }] : [];
  });
  if (turns.length === 0) return null;
  return (
    <Section title={t('sec.turns')}>
      <ul className="flex flex-col gap-2">
        {turns.slice(0, max).map(({ feature, count, link }) => (
          <li key={feature.id}>
            <button type="button" onClick={() => openFeature(feature.id, link)} className="flex min-h-14 w-full items-center gap-3 rounded-card border border-line bg-surface p-2.5 pr-3.5 text-left shadow-card active:scale-[0.98]">
              <FeatureIcon feature={feature} size={42} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{feature.title}</span>
                <span className="block text-[0.88rem] text-ink-2">{count === 1 ? t('turn.one') : t('turn.many', { n: count })}</span>
              </span>
              <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ---- right now -------------------------------------------------------------------------------------------

const MINUTES_PREF = 'hub.minutes';
type Time = 5 | 20 | null;

/** Three ideas for this moment, and how long there is. The member can switch it off in the hub's settings. */
export function RightNowCard({ pillar }: { pillar?: Pillar }): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const here = usePartnerHere();
  const atSea = useAtSea();
  const { suggestions = true } = useHubMe();
  const [minutes, setMinutes] = usePref<Time>(MINUTES_PREF, null);
  const reduced = useReducedMotion();
  const ideas = useSuggestions({ pillar, minutes: minutes ?? undefined, limit: 3 });
  const anything = useFeatures({ pillar }).length >= 3;
  if (!suggestions || !anything) return null;
  const heading = atSea ? t('now.sea') : here ? t('now.both') : partner ? t('now.quiet') : t('now.solo');
  const pop = reduced ? { duration: 0 } : { type: 'spring' as const, duration: 0.45, bounce: 0.35 };

  // The otters are drawn in px, so the strip they stand in is too: they sit on the card at any text size.
  return (
    <section className="relative -mt-3 pt-[48px]" aria-label={heading}>
      <div className="pointer-events-none absolute right-5 top-0 flex h-[64px] items-start overflow-hidden" aria-hidden="true">
        <AnimatePresence initial={false}>
          {here && (
            <motion.span key="them" initial={{ y: 64 }} animate={{ y: 0 }} exit={{ y: 64 }} transition={pop} className="-mr-2">
              <OtterAvatar look={partner?.otter} size={72} mood="happy" />
            </motion.span>
          )}
        </AnimatePresence>
        <OtterAvatar look={me.otter} size={72} mood={here ? 'happy' : 'calm'} />
      </div>
      <Card className="relative">
        <h2 className="font-display text-[1.25rem] font-semibold leading-tight text-ink">{heading}</h2>
        {ideas.length > 0 ? (
          <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
            <AnimatePresence initial={false} mode="popLayout">
              {ideas.map((f) => (
                <motion.li
                  key={f.id} layout={!reduced} className="min-w-0"
                  initial={reduced ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.12 } }} transition={{ duration: reduced ? 0 : 0.25 }}
                >
                  <FeatureTile id={f.id} size="sm" />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="py-6 text-center text-[0.95rem] text-ink-2">{t('now.none')}</p>
        )}
        <SegmentedControl
          // Labels wrap rather than being cut off; with very large text the control lays itself out in two columns.
          className="mt-3 [&_[role=radio]]:min-h-11 [&_[role=radio]]:px-0.5 [&_[role=radio]>span]:whitespace-normal [&_[role=radio]>span]:leading-tight"
          size="sm" label={t('now.time')} value={String(minutes)} onChange={(v) => setMinutes(v === 'null' ? null : (Number(v) as Time))}
          options={[{ value: '5', label: t('now.few') }, { value: '20', label: t('now.while') }, { value: 'null', label: t('now.norush') }]}
        />
      </Card>
    </section>
  );
}

// ---- surprise us -----------------------------------------------------------------------------------------

/** The needle picks. `pool` is what the page is showing: pillar, chips and query. */
export function SurpriseButton({ pool }: { pool?: FeatureFilter }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)}
        className="flex min-h-16 w-full items-center gap-3.5 rounded-card border border-line bg-shell-soft bg-speckle p-3 text-left shadow-card transition-transform active:scale-[0.98]"
      >
        <Compass size={48} angle={28} />
        <span className="min-w-0">
          <span className="block font-display text-[1.15rem] font-semibold leading-tight text-ink">{t('surprise.button')}</span>
          <span className="block text-[0.9rem] text-ink-2">{t('surprise.hint')}</span>
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('surprise.title')} tone="shell">
        <Spin filter={pool ?? {}} />
      </Sheet>
    </>
  );
}

function Spin({ filter }: { filter: FeatureFilter }): ReactElement {
  const listed = useFeatures(filter);
  const wider = useFeatures(filter.pillar ? { pillar: filter.pillar } : {});
  const recents = useRecents();
  const atSea = useAtSea();
  const { features } = useVisible();
  const { seed, day } = useDaySeed();
  const reduced = useReducedMotion();
  // The pool is what was on the page when the sheet opened; it does not shift under the needle.
  const [pool] = useState<HubFeature[]>(() => surprisePool(listed, wider, recents, !atSea));
  const [rejected, setRejected] = useState<string[]>([]);
  const [turns, setTurns] = useState(0);
  const [found, setFound] = useState<{ pick: HubFeature | null; roll: number }>({ pick: null, roll: 0 });
  const [spinning, setSpinning] = useState(true);
  const quick = rejected.length > 0;
  const seconds = quick ? 0.3 : 0.6;

  const spin = (without: string[], first: boolean): void => {
    const { roll, firsts } = readSurprise(day);
    const still = pool.filter((f) => features.some((v) => v.id === f.id));
    const { pick, firsts: shown } = first ? firstPick(still, seed, roll, firsts) : { pick: surprisePick(still, seed, roll, without), firsts };
    setRejected(without);
    setFound({ pick, roll });
    if (!pick) {
      setSpinning(false);
      return;
    }
    setPref(SURPRISE_PREF, { day, roll: roll + 1, firsts: shown });
    setSpinning(true);
    setTurns((n) => n + (first ? 450 : 540));
    if (reduced) return;
    const ticks = first ? 10 : 4;
    for (let i = 0; i < ticks; i++) sfx.play('tick', { volume: 0.5, pitch: 1.2 - (i / ticks) * 0.5, delay: (first ? 0.6 : 0.3) * Math.sqrt(i / ticks) });
  };
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => {
      setSpinning(false);
      sfx.play('pop');
      haptics.light();
    }, reduced ? 150 : seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [spinning, seconds, reduced]);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    spin([], true);
    // The first spin starts with the sheet; every later one is a tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { pick, roll } = found;
  // The spicier tier was switched off while its card was on the table: the needle moves on.
  const visible = pick !== null && features.some((f) => f.id === pick.id);
  useWhenGone(visible, () => {
    if (pick) spin([...rejected, pick.id], false);
  });
  return (
    <div className="flex flex-col items-center gap-4 pb-2">
      <Compass size={112} angle={turns} seconds={seconds} />
      <div className="flex min-h-[21rem] w-full flex-col gap-3" aria-live="polite">
        {spinning ? (
          <p className="text-center text-ink-2">{t('surprise.spinning')}</p>
        ) : pick && visible ? (
          <motion.div key={`${pick.id}|${roll}`} className="flex flex-col gap-3" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={reduced ? { duration: 0.15 } : { type: 'spring', duration: 0.22, bounce: 0.3 }}>
            <p className="text-center font-display text-[1.2rem] font-semibold leading-snug text-ink">{t.any('surprise.pick', { title: pick.title }, { seed: `${seed}|${roll}` })}</p>
            <div className="flex items-center gap-3.5 rounded-card border border-line bg-surface p-4 shadow-card">
              <FeatureIcon feature={pick} size={60} />
              <span className="min-w-0">
                <span className="block font-display text-[1.2rem] font-semibold leading-tight text-ink">{pick.title}</span>
                <span className="block leading-snug text-ink-2">{pick.tagline}</span>
              </span>
            </div>
            <Button
              block size="lg"
              onClick={() => {
                noteSurpriseTaken().catch(() => undefined);
                openFeature(pick.id);
              }}
            >
              {pick.openLabel}
            </Button>
            <InviteControl key={pick.id} id={pick.id} />
            <Button block variant="ghost" onClick={() => spin([...rejected, pick.id], false)}>
              {t('surprise.not')}
            </Button>
          </motion.div>
        ) : (
          <div className="flex flex-col items-center gap-4 pt-6">
            <p className="text-center text-[1.05rem] text-ink-2">{t('surprise.empty')}</p>
            <Button onClick={() => spin([], true)}>{t('surprise.again')}</Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Members in the Raft's order, with whether each is aboard: used by the plank. */
export function OurPlank({ ids }: { ids: readonly string[] }): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const here = usePartnerHere();
  const pair = useMemo(() => (partner && here ? [me, partner] : [me]), [me, partner, here]);
  if (!partner || ids.length === 0) return null;
  return (
    <section aria-label={t('sec.ours')} className="relative pt-[36px]">
      <div className={cx('pointer-events-none absolute inset-x-4 top-0 flex', pair.length === 2 ? 'justify-between' : 'justify-end')} aria-hidden="true">
        {pair.map((m) => (
          <OtterAvatar key={m.id} look={m.otter} size={54} mood={pair.length === 2 ? 'love' : 'sleepy'} />
        ))}
      </div>
      {/* Driftwood: a speckled plank with grain lines and two pegs. */}
      <div className="relative overflow-hidden rounded-card border border-line-strong bg-shell-soft bg-speckle px-3 pb-2 pt-2.5 shadow-card">
        <span className="absolute left-2.5 top-2.5 h-2 w-2 rounded-pill bg-line-strong" aria-hidden="true" />
        <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-pill bg-line-strong" aria-hidden="true" />
        <h2 className="text-center font-display text-[1.2rem] font-semibold text-ink">{t('sec.ours')}</h2>
        <ul className="mt-1 flex flex-wrap justify-center gap-x-2 gap-y-1">
          {ids.map((id) => (
            <li key={id} className="w-[5.25rem]">
              <FeatureTile id={id} size="sm" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
