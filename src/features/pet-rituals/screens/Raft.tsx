// The Raft Up ceremony. The kit owns the night, the hold and the Pearl; this screen only makes a scene of them.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, sfx, useReducedMotion } from '@/core/fx';
import { now, useSession } from '@/core/sdk';
import { Button, Screen, cx, toast } from '@/core/ui';
import { breathClock, getPattern } from '@/kits/pet-calm-kit';
import { PawHold, setWhereabouts, useCoveSettings, useRaftUp, useWhereabouts } from '@/kits/pet-cove-kit';
import type { RaftUpResult } from '@/kits/pet-cove-kit';
import { NightStage } from '../components/NightStage';
import { RaftScene } from '../components/RaftScene';
import type { RaftMoment } from '../components/RaftScene';
import { quantise } from '../components/swell';
import { RAFT } from '../constants';
import { LANTERN_COPY } from '../content/lantern';
import { RAFT_CAPTIONS, RAFT_COPY, RAFT_SCENES, fill } from '../content/raft';
import { markPearlShown, pearlShown } from '../data/prefs';
import { warn } from '../data/warn';
import { asleepUntil, pick, raftKey } from '../logic/night';
import type { RaftKey } from '../logic/night';
import { useRitual } from '../ritual';
import { useKelp, useOtterCall } from './shared';

type Step = readonly [RaftMoment, number];
const FALL: readonly Step[] = [['pearl', 1100], ['landed', 1600]];
const MEET: readonly Step[] = [['drift', 900], ['clasp', 400], ...FALL];
const SEQUENCES = { wrap: [['wrap', 1600]], raftUp: MEET, arrival: [['loosen', 600], ...MEET], pearl: FALL } as const satisfies Record<string, readonly Step[]>;
type Sequence = keyof typeof SEQUENCES;
const LIT: Record<RaftKey, number> = { open: 0, theirs: 2, mine: 3, rafted: 5 };
const SETTLE_MS = 3000;
const SAMPLE_MS = 100;

/** A sleeper's slow breath, 0..1 in coarse steps; nothing under reduced motion. */
function useSleepingBreath(on: boolean): number | undefined {
  const [breath, setBreath] = useState(0);
  useEffect(() => {
    if (!on) return;
    const clock = breathClock(getPattern('long-ebb'));
    const from = performance.now();
    const timer = setInterval(() => setBreath(quantise(clock(performance.now() - from).lungs)), SAMPLE_MS);
    return () => clearInterval(timer);
  }, [on]);
  return on ? breath : undefined;
}

/** True once nobody has touched the screen for a while. */
function useNightLight(on: boolean): boolean {
  const [asleep, setAsleep] = useState(false);
  useEffect(() => {
    if (!on) return;
    let timer = 0;
    const wake = (): void => {
      setAsleep(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAsleep(true), RAFT.nightLightAfterMs);
    };
    wake();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => { window.clearTimeout(timer); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  }, [on]);
  return on && asleep;
}

export function Raft(): ReactNode {
  const { me, partner, my, their, done } = useRitual();
  const { space } = useSession();
  const raft = useRaftUp();
  const kelp = useKelp();
  const call = useOtterCall();
  const reduced = useReducedMotion();
  const voyage = useWhereabouts(me.id).state === 'voyage';
  const [settings, patchSettings] = useCoveSettings();

  // My hold is written before the pad has finished its moment: until then the scene stays as it was.
  const [settling, setSettling] = useState(false);
  const [result, setResult] = useState<{ night: string; res: RaftUpResult } | null>(null);
  const [before, setBefore] = useState<'open' | 'theirs'>('open');
  const live = result?.night === raft.night && result.res.state === 'rafted' ? 'rafted' : raftKey(raft);
  if ((live === 'open' || live === 'theirs') && live !== before) setBefore(live);
  const waiting = settling && raft.mine;
  const view: RaftKey = waiting ? before : live;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const night = raft.night;
  const onHeld = useCallback((res: RaftUpResult): void => {
    setResult({ night, res });
    setSettling(false);
    setWhereabouts({ state: 'asleep', until: asleepUntil(now()) }).catch((error: unknown) => warn('tucking the otter in', error));
  }, [night]);

  // ---- sequences: what plays when the scene changes ----
  const [steps, setSteps] = useState<readonly Step[]>([]);
  const [playing, setPlaying] = useState<Sequence | null>(null);
  const [from, setFrom] = useState<'open' | 'theirs' | 'mine'>('open');
  const shown = useRef<RaftKey | null>(null);
  const heldHere = result?.night === night;
  useEffect(() => {
    const was = shown.current;
    shown.current = view;
    if (was === view) return;
    const play = (name: Sequence): void => {
      setPlaying(name);
      setFrom(was === 'theirs' || was === 'mine' ? was : 'open');
      setSteps(reduced ? (name === 'wrap' ? [] : [['landed', 1600]]) : SEQUENCES[name]);
    };
    if (view === 'mine' && heldHere) {
      play('wrap');
      call('hum');
    } else if (view === 'rafted' && !pearlShown(night)) {
      play(was === 'mine' ? 'arrival' : heldHere ? 'raftUp' : 'pearl');
    }
  }, [view, heldHere, night, reduced, call]);

  const moment: RaftMoment = steps[0]?.[0] ?? 'still';
  const water = useRef<HTMLDivElement>(null);
  const landed = moment === 'landed';
  useEffect(() => {
    if (!landed || pearlShown(night)) return;
    markPearlShown(night);
    sfx.play('pearl');
    const box = water.current?.getBoundingClientRect();
    celebrate('pearls', { count: 12, power: 0.5, origin: box ? { x: box.left + box.width / 2, y: box.top + box.height * 0.5 } : null });
    call('purr');
  }, [landed, night, call]);
  useEffect(() => {
    if (!steps.length) return;
    const timer = setTimeout(() => setSteps(steps.slice(1)), steps[0][1]);
    return () => clearTimeout(timer);
  }, [steps]);

  const anchored = view === 'mine' || view === 'rafted';
  const asleep = useNightLight(anchored);
  const breath = useSleepingBreath(anchored && !reduced && moment !== 'drift');
  const leaning = raft.bothHoldingNow && !anchored;
  const lights = moment === 'loosen' ? LIT.mine : LIT[view];
  const names = { my, their };
  const captionKey = view === 'open' ? (!raft.inWindow ? 'openEarly' : voyage ? 'openVoyage' : 'open') : view === 'rafted' && playing === 'arrival' && steps.length > 0 ? 'arrival' : view;
  const scene = view === 'open' ? (partner ? RAFT_SCENES.open : RAFT_SCENES.openAlone) : view === 'theirs' ? RAFT_SCENES.theirs : null;

  const setTap = (tapToHold: boolean): void => {
    patchSettings({ tapToHold }).catch((error: unknown) => { warn('saving a setting', error); toast(LANTERN_COPY.hiccup); });
  };
  return (
    <Screen night title={RAFT_COPY.title} back padded={false} className={cx(asleep && 'rt-asleep')}>
      <div className="flex min-h-full flex-col" data-raft={view} data-moment={moment}>
        <div ref={water} className="relative min-h-[256px] flex-1">
          <NightStage className="absolute inset-0" timeOfDay="night" weather="glimmer" kelp={kelp} label={scene ? fill(scene, names) : undefined}
            garland={{ count: 5, lit: Array.from({ length: 5 }, (_, i) => i < lights), level: view === 'mine' || moment === 'loosen' ? 'low' : 'lit', sway: leaning && !reduced, stagger: reduced ? 0 : view === 'mine' ? 120 : 100 }}>
            {(frame) => <RaftScene view={view} moment={moment} frame={frame} me={me.id} partner={partner?.id ?? null} meLeft={space?.members[0]?.id === me.id} from={from} leaning={leaning} breath={breath} />}
          </NightStage>
        </div>
        <div className="flex flex-col items-center gap-3 px-5 pt-1 pb-6">
          <p role="status" data-caption className="rt-chrome max-w-sm text-center font-display text-xl text-balance text-ink">{fill(pick(RAFT_CAPTIONS[captionKey], night), names)}</p>
          {anchored
            ? <Button block size="lg" onClick={done}>{RAFT_COPY.goodnight}</Button>
            : (
              <>
                <div onPointerDownCapture={() => setSettling(true)} onKeyDownCapture={() => setSettling(true)} onClickCapture={() => setSettling(true)}>
                  <PawHold holdMs={RAFT.holdMs} size={RAFT.padSize} onComplete={onHeld} />
                </div>
                <Button variant="ghost" size="sm" onClick={() => setTap(!settings.tapToHold)}>{settings.tapToHold ? RAFT_COPY.holdInstead : RAFT_COPY.tapInstead}</Button>
              </>
            )}
        </div>
      </div>
    </Screen>
  );
}
