// The moment after saving: the otter fluffs up, and hard days are met kindly (spec 3.3, 8).
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { Button, Card, Row, Screen, Skeleton, Stack, cx, toast } from '@/core/ui';
import { CareToast, useCareItems } from '@/kits/pet-cove-kit';
import { Otter, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterCall, OtterFace } from '@/kits/pet-otter-kit';
import { clock } from '../ui/clock';
import { savedLine } from '../content/lines';
import { STATES } from '../content/states';
import { leftUnticked } from '../goals';
import { isRough } from '../pad';
import { deleteEntry, forgetOutcome, todayCount, undoEntry, undoUntil, useCareOutcome, useMyEntries, useMyEntry, useSkyOf, useWakeAt } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { EntryRow, SeaState } from '../types';
import { HardDayCard } from '../ui/HardDayCard';
import { SeaGlyph } from '../ui/SeaGlyph';
import { NothingHere } from '../ui/NothingHere';
import { Waves } from '../ui/Waves';
import { confirmTakeDown } from '../ui/sky';
import { useSettled } from '../ui/useSettled';
import { useLaunch } from '../useLaunch';
import '../ui/fluff.css';

const MOOD: Record<SeaState, { face: OtterFace; call: OtterCall }> = {
  sparkling: { face: 'delighted', call: 'chirp' },
  still: { face: 'calm', call: 'purr' },
  choppy: { face: 'thoughtful', call: 'coo' },
  foggy: { face: 'tender', call: 'hum' },
};
const GROOM_MS = 1600;
const LATE_MS = 4000;
const ON_ITS_WAY = 'Saved. Your Warmth is on its way.';
const LATER = "Saved. Your Warmth will catch up when you're back online.";
const PUFFS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.3;
  return { '--dx': `${Math.round(Math.cos(a) * 92)}px`, '--dy': `${Math.round(Math.sin(a) * 78)}px`, animationDelay: `${0.65 + (i % 4) * 0.06}s` } as CSSProperties;
});

function Blanket({ still }: { still: boolean }): ReactNode {
  return (
    <svg viewBox="0 0 220 70" className={cx('absolute -bottom-1 left-1/2 w-52 -translate-x-1/2', !still && 'overflow-visible')} aria-hidden="true" focusable="false">
      <g className={still ? undefined : 'fu-blanket'}>
        <path d="M14 66 Q8 34 34 22 Q74 34 112 24 Q160 12 204 26 Q212 46 206 66Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth={3} strokeLinejoin="round" />
        <path d="M17 40 Q70 52 114 41 Q162 30 207 43 M16 55 Q70 66 114 56 Q162 46 207 58" fill="none" stroke="var(--oh-pearl)" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" />
      </g>
    </svg>
  );
}

function FluffingOtter({ entry, who }: { entry: EntryRow; who: Who }): ReactNode {
  const reduced = useReducedMotion();
  const just = now() - entry.at < 60_000;
  const [grooming, setGrooming] = useState(just && !reduced);
  const mood = MOOD[entry.state];
  useEffect(() => {
    if (!just) return undefined;
    const t = setTimeout(() => {
      setGrooming(false);
      playOtterCall(mood.call, { memberId: who.me.id });
    }, reduced ? 250 : GROOM_MS);
    return () => clearTimeout(t);
    // Once per visit: `just` turning false later changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);
  const s = STATES[entry.state];
  return (
    <div className="flex flex-col items-center">
      <div className={cx('relative grid size-56 place-items-center rounded-pill', s.soft)}>
        <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-pill"><Waves height={78} /></span>
        <div className={cx('relative', grooming && 'fu-fluff')}>
          <Otter memberId={who.me.id} size={212} pose={grooming ? 'groom' : 'float'} face={grooming ? 'content' : mood.face} loft={grooming ? 0.7 : 1} animate label="Your otter, fluffing up" />
        </div>
        {entry.state === 'foggy' && !grooming && <Blanket still={reduced || !just} />}
        {entry.state === 'sparkling' && just && !reduced && PUFFS.map((style, i) => (
          <span key={i} aria-hidden="true" className="fu-puff pointer-events-none absolute left-1/2 top-1/2 size-4 rounded-pill border-2 border-shell bg-surface" style={style} />
        ))}
      </div>
      <p className={cx('mt-3 flex items-center gap-2 font-display text-xl font-semibold', s.text)}><SeaGlyph state={entry.state} size={26} />{s.name}</p>
      <p className="mt-1 text-balance text-center text-lg font-bold text-ink">{savedLine(entry.state, entry.id)}</p>
    </div>
  );
}

/** What came of the care log: a toast on bright water, one plain line on rough water, patience when offline. */
function CareNews({ entry, onUndone }: { entry: EntryRow; onUndone(): void }): ReactNode {
  const outcome = useCareOutcome(entry.id);
  const status = outcome?.status;
  const { online } = useConnection();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (status !== 'pending') return undefined;
    const t = setTimeout(() => setLate(true), LATE_MS);
    return () => clearTimeout(t);
  }, [status]);
  if (!outcome) return null;
  if (outcome.status === 'later' || (outcome.status === 'pending' && late)) return <p role="status" className="text-center text-ink-2">{online ? ON_ITS_WAY : LATER}</p>;
  if (outcome.status !== 'done') return null;
  const { result } = outcome;
  if (!isRough(entry.state)) return <CareToast result={result} onDone={() => forgetOutcome(entry.id)} onUndo={(ok) => { if (ok) onUndone(); }} />;
  const bits = [result.warmthGained > 0 ? `+${result.warmthGained} Warmth` : '', result.shells > 0 ? `+${result.shells} Shells` : '', result.pearls > 0 ? `+${result.pearls} ${result.pearls === 1 ? 'Pearl' : 'Pearls'}` : ''].filter(Boolean);
  return <p role="status" className="text-center font-semibold text-ink-2">{bits.length ? `${bits.join(', ')}. Quietly added.` : 'Noted. Your Warmth is already full.'}</p>;
}

function WhoSees({ entry, who }: { entry: EntryRow; who: Who }): ReactNode {
  const sky = useSkyOf(who.me.id);
  const [left, setLeft] = useState(false);
  const name = who.partner?.name;
  if (!name) return null;
  if (entry.share === 'full') return <p className="text-center font-semibold text-ink">Shared with {name}.</p>;
  if (entry.share === 'sky') return sky ? <p className="text-center font-semibold text-ink">{name} can see a {STATES[sky.state].name} sky until {clock(sky.until)}.</p> : null;
  if (!sky || left) return null;
  return (
    <Card variant="flat">
      <p className="text-pretty font-semibold text-ink">Your sky still shows {STATES[sky.state].name} from {clock(sky.at)}.</p>
      <Row gap={2} className="mt-2" wrap>
        <Button size="sm" variant="secondary" onClick={() => setLeft(true)}>Leave it</Button>
        <Button size="sm" variant="ghost" onClick={() => void confirmTakeDown(who)}>Take it down</Button>
      </Row>
    </Card>
  );
}

/** A goal my partner can see would have shown them this check-in, so it was left alone. Say so, or it looks broken. */
function GoalNote({ entry }: { entry: EntryRow }): ReactNode {
  const goal = leftUnticked(useCareItems(), entry.item);
  if (!goal) return null;
  return <p className="wrap-anywhere text-balance text-center text-ink-2">“{goal.title}” is a goal you share, so this private note didn't tick it. Tick it by hand if you like.</p>;
}

export default function Fluffed({ id, who }: { id: string; who: Who }): ReactNode {
  const nav = useNav();
  const { query, done } = useLaunch();
  const { entry, loading } = useMyEntry(id);
  const { entries } = useMyEntries();
  const outcome = useCareOutcome(id);
  const [undoing, setUndoing] = useState(false);
  const undoEnds = entry ? undoUntil(entry) : 0;
  useWakeAt(undoEnds);
  const settled = useSettled();

  if (loading) return <Screen title="Fluffed"><Skeleton className="mx-auto size-56 rounded-pill" /></Screen>;
  if (!entry) return undoing ? <Screen title="Fluffed"><span /></Screen> : <NothingHere title="Fluffed" />;

  const undo = async (): Promise<void> => {
    setUndoing(true);
    await undoEntry(who, entry);
    toast('Undone. As if the tide had it.');
    done();
  };
  const undoneByToast = async (): Promise<void> => {
    setUndoing(true);
    await deleteEntry(who, entry);
    done();
  };
  const toastHasUndo = outcome?.status === 'done' && !isRough(entry.state);
  const more = todayCount(entries, entry.day) < LIMITS.perDay;
  return (
    <Screen title="Fluffed" back={done}
      footer={(
        <Row gap={2}>
          {more && <Button variant="secondary" className="disabled:opacity-100" disabled={!settled} onClick={() => nav.go(`/new${query}`, { replace: true })}>Add another</Button>}
          <Button className="flex-1 disabled:opacity-100" size="lg" disabled={!settled} onClick={done}>Done</Button>
        </Row>
      )}>
      <Stack gap={4}>
        <FluffingOtter key={entry.id} entry={entry} who={who} />
        <CareNews entry={entry} onUndone={() => void undoneByToast()} />
        <GoalNote entry={entry} />
        <WhoSees entry={entry} who={who} />
        {isRough(entry.state) && <HardDayCard who={who} />}
        {now() < undoEnds && !toastHasUndo && <Button variant="ghost" size="sm" className="mx-auto" loading={undoing} onClick={() => void undo()}>Undo</Button>}
      </Stack>
    </Screen>
  );
}
