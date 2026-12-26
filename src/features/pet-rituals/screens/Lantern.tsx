// Lantern Hour: unlit, lit, out. All of it lives on this phone; only a line for tomorrow becomes a private Cove item.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Droplets, MoonStar } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, Chip, Screen, TextField, toast } from '@/core/ui';
import { SoundscapeBar, calmCue, useSoundscape } from '@/kits/pet-calm-kit';
import { nightKey, useCovePlaces, useRaftUp } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import { LanternRow } from '../components/LanternRow';
import { NightStage } from '../components/NightStage';
import { LANTERN, MODULE, lanternSpeed } from '../constants';
import { LANTERN_COPY, LANTERN_LINES, LANTERN_SCENES, LINE_NEEDS_PARKED } from '../content/lantern';
import { fill } from '../content/raft';
import { closeLantern } from '../data/care';
import { dropLine, parkLine, stillFloating, useCarried } from '../data/line';
import { lanternItem, nightRecord, refKey, saveNight, useLanternPrefs, useNightRecord } from '../data/prefs';
import type { LanternPrefs } from '../data/prefs';
import { isLit, lanternPhase, roundUpTo5, stillDim, tonight } from '../logic/lantern';
import type { LanternNight, LanternStage, Ticks } from '../logic/lantern';
import { pick } from '../logic/night';
import { useRitual } from '../ritual';
import { LanternSetup } from './LanternSetup';
import { PendingNote, quietly, useKelp, useTick } from './shared';

export function Lantern(): ReactNode {
  const { fast } = useRitual();
  const [prefs] = useLanternPrefs();
  const rec = tonight(useNightRecord(), nightKey(now()));
  const lit = isLit(rec);
  // Also notices a new night while the screen is open.
  useTick(fast ? 1000 : 60_000);
  if (!rec) return <Unlit prefs={prefs} />;
  return lit ? <Lit rec={rec} prefs={prefs} /> : <Out rec={rec} />;
}

interface SceneProps { stage: 'unlit' | LanternStage | 'out'; ticks: Ticks; dim?: number; night: boolean; pose?: OtterPose; face?: OtterFace }
function Scene({ stage, ticks, dim = 0, night, pose = 'float', face = 'sleepy' }: SceneProps): ReactNode {
  const { me, my } = useRitual();
  const kelp = useKelp();
  const reduced = useReducedMotion();
  const out = stage === 'out';
  const level = stage === 'low' || stage === 'ember' ? stage : out ? 'ember' : 'lit';
  return (
    <NightStage className="relative h-[240px]" timeOfDay={night ? 'night' : 'dusk'} kelp={kelp} shade={LANTERN.maxSkyDim * dim} label={fill(LANTERN_SCENES[stage], { my, n: ticks.filter(Boolean).length })}
      garland={{ count: 3, lit: out ? [true, true, true] : ticks, level, glow: 1 - LANTERN.glowShrink * dim, stagger: out && !reduced ? 260 : 0 }}>
      {(frame) => {
        const size = frame.width * 0.56;
        return <div className="absolute left-1/2 -translate-x-1/2" style={{ top: frame.height * 0.62 - size * 0.625 }}><Otter memberId={me.id} pose={pose} face={face} size={size} label="" /></div>;
      }}
    </NightStage>
  );
}

function Unlit({ prefs }: { prefs: LanternPrefs }): ReactNode {
  const { partner } = useRitual();
  const [setup, setSetup] = useState(!prefs.setupDone);
  const light = (): void => {
    const at = now();
    saveNight({ night: nightKey(at), litAt: at, ticks: [false, false, false] });
    sfx.tone(392, 0.18, { volume: 0.22, type: 'sine', attack: 0.02 });
    sfx.tone(523, 0.18, { volume: 0.22, type: 'sine', attack: 0.02, delay: 0.18 });
    haptics.light();
  };
  return (
    <Screen night title={LANTERN_COPY.title} back padded={false} footer={<Button block size="lg" onClick={light}>{LANTERN_COPY.light}</Button>}>
      <div data-lantern="unlit">
        <Scene stage="unlit" ticks={[false, false, false]} night={false} />
        <div className="flex flex-col gap-4 px-5 pb-6">
          <p className="text-center font-display text-xl text-balance text-ink">{LANTERN_COPY.intro}</p>
          <Card>
            <ul className="flex flex-col gap-3">
              {prefs.items.map((ref) => {
                const item = lanternItem(ref);
                return <li key={refKey(ref)} className="flex items-center gap-3 text-ink"><span aria-hidden="true" className="text-xl">{item.icon}</span><span className="min-w-0 break-words">{item.label}</span></li>;
              })}
            </ul>
          </Card>
          <Button variant="ghost" className="self-center" onClick={() => setSetup(true)}>{LANTERN_COPY.change}</Button>
        </div>
      </div>
      <LanternSetup key={partner?.id} open={setup} onClose={() => setSetup(false)} />
    </Screen>
  );
}

/** Ticks and lines are written onto whatever the record says now, not what it said when this screen drew. */
function amend(patch: (rec: LanternNight) => Partial<LanternNight>): void {
  const rec = nightRecord();
  if (rec && rec.endedAt === undefined) saveNight({ ...rec, ...patch(rec) });
}
const setTick = (ticks: Ticks, i: number, on: boolean): Ticks => ticks.map((t, k) => (k === i ? on : t)) as Ticks;

function Lit({ rec, prefs }: { rec: LanternNight; prefs: LanternPrefs }): ReactNode {
  const nav = useNav();
  const { params, carried, fast, held, toastCare } = useRitual();
  const reduced = useReducedMotion();
  const hasCalm = useCovePlaces().some((p) => p.module === 'pet-calm');
  const speed = lanternSpeed(fast);
  const look = lanternPhase((now() - rec.litAt) * speed);
  const dim = prefs.dimScene && !reduced ? look.dim : stillDim(look.stage);

  const close = (): void => {
    calmCue('done');
    quietly('closing the lantern', closeLantern({ speed, item: params.get('item') ?? undefined, held }).then(toastCare));
  };
  return (
    <Screen night title={LANTERN_COPY.title} back padded={false} footer={<Button block size="lg" onClick={close}>{LANTERN_COPY.out}</Button>}>
      <div data-lantern="lit" data-stage={look.stage}>
        <Scene stage={look.stage} ticks={rec.ticks} dim={dim} night={look.night} />
        <div className="flex flex-col gap-4 px-5 pb-6">
          <div className="text-center">
            <p className="font-display text-xl text-balance text-ink">{look.stage === 'ember' ? LANTERN_COPY.ember : pick(look.stage === 'lit' ? LANTERN_LINES.lighting : LANTERN_LINES.low, rec.night)}</p>
            {look.stage !== 'ember' && <p role="timer" className="mt-1 text-ink-2" data-wick>{LANTERN_COPY.wick(roundUpTo5(look.minutesLeft))}</p>}
          </div>
          <ul className="flex flex-col gap-3">
            {prefs.items.map((ref, i) => {
              const item = lanternItem(ref);
              if (item.kind === 'line') return <LineRow key={refKey(ref)} slot={i} item={item} rec={rec} />;
              return <LanternRow key={refKey(ref)} item={item} ticked={rec.ticks[i]} onToggle={() => { amend((r) => ({ ticks: setTick(r.ticks, i, !r.ticks[i]) })); calmCue('tick'); }} />;
            })}
          </ul>
          <section className="flex flex-col gap-3" aria-label={LANTERN_COPY.extras}>
            <h2 className="font-display text-lg text-ink">{LANTERN_COPY.extras}</h2>
            <div className="flex flex-wrap gap-2">
              <Chip icon={MoonStar} onClick={() => nav.go(`/lantern/lullaby${carried}`)}>{LANTERN_COPY.lullaby}</Chip>
              {hasCalm && <Chip icon={Droplets} onClick={() => nav.open('pet-calm', `/?tool=release&from=${MODULE}`)}>{LANTERN_COPY.unknot}</Chip>}
            </div>
            <SoundscapeBar compact defaultId="swell" />
          </section>
          <PendingNote />
        </div>
      </div>
    </Screen>
  );
}

const BOAT_MS = 700;
function LineRow({ slot, item, rec }: { slot: number; item: ReturnType<typeof lanternItem>; rec: LanternNight }): ReactNode {
  const { me } = useRitual();
  const reduced = useReducedMotion();
  const carried = useCarried();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [boat, setBoat] = useState<string | null>(null);
  const parked = rec.line && 'text' in rec.line ? rec.line.text : null;
  const floating = stillFloating(carried, now());

  const park = async (line: string): Promise<void> => {
    setBusy(true);
    const result = await parkLine(me.id, carried, line);
    setBusy(false);
    if (!result.ok) {
      toast(result.full ? LANTERN_COPY.full : LANTERN_COPY.hiccup);
      return;
    }
    const line2 = result.itemId && result.text ? { itemId: result.itemId, text: result.text } : ({ none: true } as const);
    amend((r) => ({ ticks: setTick(r.ticks, slot, true), line: line2 }));
    calmCue('tick');
    setOpen(false);
    setText('');
    if (result.text && !reduced) {
      setBoat(result.text);
      setTimeout(() => setBoat(null), BOAT_MS);
    }
  };
  const edit = (): void => { setText(parked ?? ''); setOpen(true); };

  let inside: ReactNode;
  if (boat !== null) {
    inside = (
      <div className="overflow-hidden" aria-hidden="true">
        <div className="rt-boat flex items-end gap-2">
          <svg viewBox="0 0 64 40" className="h-10 w-16 shrink-0"><path d="M4 22H60L50 37H14ZM32 3V22H12Z M32 3V22H52Z" fill="var(--oh-surface)" stroke="var(--oh-ink-2)" strokeWidth="2" strokeLinejoin="round" /></svg>
          <span className="truncate font-display text-ink">{boat}</span>
        </div>
      </div>
    );
  } else if (open) {
    inside = (
      <div className="flex flex-col gap-3">
        {floating && (
          <div className="flex flex-wrap items-center gap-2" data-floating>
            <p className="w-full break-words text-ink">{LANTERN_COPY.floating(floating.title)}</p>
            <Button size="sm" variant="secondary" onClick={() => setText(floating.title)}>{LANTERN_COPY.carryAgain}</Button>
            <Button size="sm" variant="ghost" onClick={() => void dropLine(floating.id)}>{LANTERN_COPY.letGo}</Button>
          </div>
        )}
        <TextField label={LANTERN_COPY.field} value={text} onChange={setText} maxLength={LANTERN.lineMax} showCount={text.length >= 50}
          onSubmit={() => { if (text.trim() || parked) void park(text); }} />
        <Button block loading={busy} disabled={!text.trim() && !parked} onClick={() => void park(text)}>{LANTERN_COPY.park}</Button>
        <Button block variant="ghost" disabled={busy} onClick={() => void park('')}>{LANTERN_COPY.nothing}</Button>
      </div>
    );
  } else if (rec.line) {
    inside = (
      <div className="flex flex-wrap items-center gap-x-2 pl-[56px]" data-parked={parked !== null}>
        <p className="min-w-0 flex-1 basis-32 break-words text-ink">{parked !== null ? LANTERN_COPY.parked(parked) : LANTERN_COPY.noneParked}</p>
        <Button size="sm" variant="ghost" onClick={edit}>{LANTERN_COPY.edit}</Button>
      </div>
    );
  }
  return <LanternRow item={item} ticked={rec.ticks[slot]} open={open} onToggle={() => (open ? setOpen(false) : edit())}>{inside}</LanternRow>;
}

function Out({ rec }: { rec: LanternNight }): ReactNode {
  const nav = useNav();
  const { carried, done } = useRitual();
  const mine = useRaftUp().mine;
  const playing = useSoundscape().playing !== undefined;
  const parked = rec.line !== undefined && 'text' in rec.line;
  const lines = LANTERN_LINES.out.filter((l) => parked || l !== LINE_NEEDS_PARKED);
  return (
    <Screen night title={LANTERN_COPY.title} back padded={false}
      footer={mine
        ? <Button block size="lg" onClick={done}>{LANTERN_COPY.done}</Button>
        : (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <Button className="flex-1 basis-32" size="lg" variant="ghost" onClick={done}>{LANTERN_COPY.done}</Button>
            <Button className="flex-1 basis-32" size="lg" onClick={() => nav.go(`/raft${carried}`)}>{LANTERN_COPY.raftUp}</Button>
          </div>
        )}>
      <div data-lantern="out">
        <Scene stage="out" ticks={rec.ticks} dim={1} night pose="sleep-kelp" />
        <div className="flex flex-col gap-4 px-5 pt-2 pb-6 text-center">
          <p role="status" className="font-display text-2xl text-balance text-ink">{pick(lines, rec.night)}</p>
          {mine && <p className="text-ink-2">{LANTERN_COPY.wrapped}</p>}
          {playing && <SoundscapeBar compact defaultId="swell" />}
        </div>
      </div>
    </Screen>
  );
}
