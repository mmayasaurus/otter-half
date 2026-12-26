// Sense Sweep: back into the room, one small noticed thing at a time. No typing and no wrong answers.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { haptics, semitones, sfx, useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Screen } from '@/core/ui';
import { StepCard, useBreathPrefs } from '@/kits/pet-calm-kit';
import type { SessionSummary } from '@/kits/pet-calm-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { useQuery } from '../bridge';
import { LANES, SWEEP_COPY, SWEEP_OUTRO_LINES } from '../content/lanes';
import { COUNT_AFTER } from '../logic/care';
import { CYCLES, hintIndex, initSweep, nextLane, sweepReduce, sweepSummary, trayPrompt } from '../logic/sweep';
import { RESUME, useRunClock, useRunner, useSweepPrefs } from '../store';
import { FavouriteBanner } from '../ui/FavouriteBanner';
import { PebbleTray } from '../ui/PebbleTray';
import { TrayRow } from '../ui/TrayRow';

const FULL_PAUSE_MS = 900;
/** Five pebbles climb five notes of a gentle scale. */
const NOTES = [0, 2, 4, 7, 9];

export function Sweep() {
  const query = useQuery();
  const me = useMe();
  const today = useToday();
  const reduced = useReducedMotion();
  const runner = useRunner(query);
  const [prefs, setPrefs] = useSweepPrefs();
  const [cues] = useBreathPrefs();
  const [state, dispatch] = useReducer(sweepReduce, null, () => initSweep({ intro: query.lee === '1' || prefs.intro, lanes: prefs.lanes }));
  const [said, setSaid] = useState('');
  const [closing] = useState(() => SWEEP_OUTRO_LINES[Math.floor(Math.random() * SWEEP_OUTRO_LINES.length)]);

  const latest = useRef(state);
  latest.current = state;
  const clock = useRunClock({
    countAfterSec: COUNT_AFTER.sweep,
    resumeKey: RESUME.sweep,
    onFinish: (s: SessionSummary) => {
      const { traysFilled, completed } = sweepSummary(latest.current);
      runner.finish({ tool: 'sweep', ref: 'sense-sweep', summary: { ...s, completed }, extra: { traysFilled } }, { variant: {} });
    },
  });
  const { start, stop } = clock;

  // The clock runs from the first tray on; the three breaths before it are not part of the sweep.
  const going = state.phase !== 'intro';
  const begun = useRef(false);
  useEffect(() => {
    if (!going || begun.current) return;
    begun.current = true;
    runner.begin(RESUME.sweep, { tool: 'sweep', ref: 'sense-sweep', variant: {} });
    start();
  }, [going, runner, start]);

  const { active } = state;
  const tray = state.trays[active];
  // A tray that was just filled moves on by itself; one I came back to waits for Next.
  const [filledNow, setFilledNow] = useState<number | null>(null);
  const movingOn = state.phase === 'trays' && filledNow === active && tray.status === 'filled';
  useEffect(() => {
    if (!movingOn) return;
    const t = setTimeout(() => {
      setFilledNow(null);
      dispatch({ type: 'advance' });
    }, reduced ? 0 : FULL_PAUSE_MS);
    return () => clearTimeout(t);
  }, [movingOn, reduced]);

  const found = () => {
    const got = tray.got + 1;
    if (tray.status !== 'open' || got > tray.need) return;
    haptics.tap();
    if (cues.cues.sound) sfx.tone(523.25 * semitones(NOTES[tray.got]), 0.12, { type: 'sine', volume: cues.cueVolume * 0.6, attack: 0.01 });
    setSaid(got === tray.need ? SWEEP_COPY.full : `${got} of ${tray.need}`);
    if (got === tray.need) setFilledNow(active);
    dispatch({ type: 'found' });
  };
  const swap = () => {
    const lane = nextLane(state.trays, active);
    setSaid(`Now: ${trayPrompt(tray.need, lane)}`);
    setPrefs({ lanes: state.trays.map((t, i) => (i === active ? (lane === CYCLES[i][0] ? null : lane) : (prefs.lanes[i] ?? null))) });
    dispatch({ type: 'swap' });
  };
  const step = useCallback((type: 'advance' | 'skip' | 'back' | 'begin') => {
    setFilledNow(null);
    setSaid('');
    dispatch({ type });
  }, []);

  useEffect(() => {
    if (state.phase === 'outro') haptics.success();
  }, [state.phase]);

  if (state.phase === 'intro') {
    return (
      <Screen title="Sense Sweep" scroll={false}>
        <div className="flex h-full flex-col gap-3">
          <FavouriteBanner query={query} />
          <StepCard title={SWEEP_COPY.introTitle} body={SWEEP_COPY.introBody} seconds={15} autoAdvance otterPose="breathe" onNext={() => step('begin')} onSkip={() => step('begin')} />
        </div>
      </Screen>
    );
  }

  const outro = state.phase === 'outro';
  const full = tray.status === 'filled';
  return (
    <Screen
      title="Sense Sweep"
      actions={outro ? undefined : <Button variant="ghost" size="sm" onClick={stop}>{SWEEP_COPY.finish}</Button>}
      footer={
        outro ? (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="lg" onClick={() => step('back')} aria-label="Back one tray">{SWEEP_COPY.back}</Button>
            <Button block size="lg" onClick={stop}>{SWEEP_COPY.done}</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <Button variant="ghost" icon={ArrowLeftRight} onClick={swap} disabled={full}>{SWEEP_COPY.swap}</Button>
              {full && !movingOn ? (
                <Button className="min-h-18 min-w-36 rounded-pill! px-4! whitespace-nowrap" size="lg" onClick={() => step('advance')}>{SWEEP_COPY.next}</Button>
              ) : (
                <Button className="min-h-18 min-w-36 rounded-pill! px-4! whitespace-nowrap" size="lg" onClick={found} aria-disabled={full}>{SWEEP_COPY.found}</Button>
              )}
              <Button variant="ghost" onClick={() => step('skip')} disabled={full}>{SWEEP_COPY.skip}</Button>
            </div>
            <div className="flex min-h-11 justify-center">
              {active > 0 && <Button variant="ghost" size="sm" onClick={() => step('back')} aria-label="Back one tray">{SWEEP_COPY.back}</Button>}
            </div>
          </div>
        )
      }
    >
      <div className="flex min-h-full flex-col items-center gap-4" data-still={reduced ? 'true' : undefined} data-sweep={state.phase} data-active={active}>
        <FavouriteBanner query={query} />
        <TrayRow trays={state.trays} active={outro ? null : active} />
        <div className="my-auto flex w-full flex-col items-center gap-3 py-1">
          {/* Behind the card, looking over its edge. Two names for one twitch, so that every pebble plays it again. */}
          <div className={outro ? undefined : `-mb-14 ${tray.got === 0 ? '' : tray.got % 2 === 1 ? 'pcl-twitch-a' : 'pcl-twitch-b'}`}>
            <Otter
              memberId={me.id}
              pose={outro ? 'cheer' : 'peek'}
              face={outro ? 'content' : 'curious'}
              size={outro ? 150 : 140}
              label={outro ? 'Your otter, pleased with the room' : 'Your otter, looking around with you'}
            />
          </div>
          <section
            key={outro ? 'outro' : `${active}:${tray.lane}`}
            className="pcl-flip relative z-1 flex w-full flex-col items-center gap-3 rounded-card bg-surface px-4 py-5 text-center shadow-card"
          >
            <h2 className="font-display text-2xl leading-tight text-balance text-ink">
              {outro ? SWEEP_COPY.outroTitle : full ? SWEEP_COPY.full : trayPrompt(tray.need, tray.lane)}
            </h2>
            {outro ? (
              <p className="text-base leading-relaxed text-ink-2">{closing}</p>
            ) : (
              <>
                <p className="min-h-11 text-base leading-snug text-ink-2">{LANES[tray.lane].hints[hintIndex(today, tray.lane)]}</p>
                <PebbleTray tray={tray} />
              </>
            )}
          </section>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">{said}</p>
    </Screen>
  );
}
