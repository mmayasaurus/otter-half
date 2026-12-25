// Tide Question — the quiet housekeeping while the feature is open: settle day docs that an offline answer
// touched, move a displaced answer into its author's private draft, and pair up days when both answers are in.
import { useCallback, useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { now } from '@/core/sdk';
import { getPrompt } from '@/kits/us-prompt-kit';
import { effectiveMark, marksFor, resolveDay } from './logic';
import { FEATURE, PAIR_MOMENT_WINDOW_MS, attemptPairId } from './model';
import type { TideDay } from './model';
import { sidesOf } from './pairs';
import { announcePair, pairDay, setAside, settleDay } from './store';
import { useAnswerPair, useTide } from './tide';

const report = (what: string) => (e: unknown): void => console.error(`[${FEATURE}] ${what} failed`, e);
const RETRY_MS = 15_000;

/** Runs one job per key at a time; a job that ended in 'offline' may be tried again a little later. */
function useJobs(): (key: string, job: () => Promise<unknown>) => void {
  const last = useRef(new Map<string, number>());
  return useCallback((key: string, job: () => Promise<unknown>) => {
    const at = last.current.get(key);
    if (at !== undefined && now() - at < RETRY_MS) return;
    last.current.set(key, now());
    job().then((out) => {
      if (out === 'offline') last.current.delete(key);
    }, report(key));
  }, []);
}

export function Caretaker(): ReactElement {
  const { days, unsettled, me, partner, pairs, net, deck, loaded, syncing } = useTide();
  const run = useJobs();
  const ready = net === 'online' && loaded && !syncing;

  useEffect(() => {
    if (!ready || deck !== 'ready') return;
    for (const id of unsettled) run(`settle:${id}`, () => settleDay(id, null));
  }, [ready, deck, unsettled, run]);

  useEffect(() => {
    if (!ready || !partner) return;
    for (const d of days) {
      if (d.pairedAt) {
        if (now() - d.pairedAt < PAIR_MOMENT_WINDOW_MS) announcePair(d.day).catch(report('announcing a pair'));
        continue;
      }
      if (marksFor(d).length < 2 || !effectiveMark(d, partner.id)) continue;
      const sides = sidesOf(pairs, d.day, d.promptId);
      if (sides.mine.live && sides.theirs.live) run(`pair:${d.day}`, () => pairDay(d.day));
    }
  }, [ready, days, pairs, partner, run]);

  const displaced = ready ? days.filter((d) => resolveDay(d).displaced.includes(me.id)) : [];
  return <>{displaced.map((d) => <SetAside key={`${d.day}:${d.answered[me.id]?.p}`} day={d} />)}</>;
}

function SetAside({ day }: { day: TideDay }): null {
  const { me } = useTide();
  const oldId = day.answered[me.id]?.p ?? '';
  const { state, pair } = useAnswerPair(attemptPairId(day.day, oldId, 0));
  const busy = useRef(false);
  const mine = state.mine?.body;
  const pending = state.mine?.pending === true;
  useEffect(() => {
    if (!state.ready || pending || busy.current) return;
    busy.current = true;
    setAside(day.day, me, pair, mine, getPrompt(oldId)?.text ?? '')
      .catch(report('setting an answer aside'))
      .finally(() => {
        busy.current = false;
      });
  });
  return null;
}
