// Mounted once by the shell (`app.overlay`), draws nothing. Feeds the live values of the neighbours into the ports
// and runs ./runner.ts whenever something it depends on has changed.
import { useEffect, useMemo, useRef } from 'react';
import { useMutualSwitch } from '@/core/consent';
import { addDays, useDayRecords, useLocalDay } from '@/core/days';
import { useUnlock } from '@/core/rewards';
import { useConnection } from '@/core/sdk';
import { toast } from '@/core/ui';
import { pathById } from './content/paths';
import { useSnap } from './hooks';
import { wirePorts } from './ports';
import { createRunner, type Runner } from './runner';
import { almanacCore, subscribeAlmanac } from './store';
import { t } from './strings';
import type { ChartDayIn } from './types';
import './wiring';

/** How far back a day can still earn its steps (4.10). */
const CHART_DAYS = 14;
const SETTLE_MS = 60;
const RETRY_MS = 60_000;
/** A switch older than this is not news. */
const FRESH_SWITCH_MS = 10_000;

export default function AlmanacRuntime(): null {
  useLivePorts();
  useRunner();
  useSwitchToast();
  useEffect(() => {
    if (import.meta.env.DEV) import('./dev/handle').then((m) => m.installAlmanacDev()).catch(() => undefined);
  }, []);
  return null;
}

function useLivePorts(): void {
  const today = useLocalDay();
  const records = useDayRecords(addDays(today, 1 - CHART_DAYS), today);
  const seen = records.map((r) => `${r.day}:${r.stamps}:${r.pawHold ? 1 : 0}`).join(' ');
  const chart = useMemo(
    () => (seen ? seen.split(' ') : []).map((r): ChartDayIn => {
      const [day, stamps, hold] = r.split(':');
      return { day, stamps: Number(stamps) as ChartDayIn['stamps'], held: hold === '1' };
    }),
    [seen],
  );
  useEffect(() => wirePorts({ chart: () => chart }), [chart, today]);

  const { open, openedAt, opensOn, rule } = useUnlock('meta.season-path');
  const { level, day } = rule;
  useEffect(() => {
    const at = open || !opensOn || opensOn < Date.UTC(2020, 0, 1) ? undefined : opensOn; // no Raft loaded yet: no date
    wirePorts({ unlock: () => ({ open, openedAt, opensOn: at, rule: { level, day } }) });
  }, [open, openedAt, opensOn, level, day]);

  const holidays = useMutualSwitch('packs.holidays').active;
  useEffect(() => wirePorts({ holidaysActive: () => holidays }), [holidays]);
}

function useRunner(): void {
  const { online } = useConnection();
  const run = useRef<() => void>(() => undefined);
  useEffect(() => {
    let core = almanacCore();
    let runner: Runner = createRunner(core);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      if (core !== almanacCore()) runner = createRunner((core = almanacCore()));
      void runner.run();
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(go, SETTLE_MS);
    };
    run.current = soon;
    const stop = subscribeAlmanac(soon);
    // A grant that was only queued has no document of its own to wake us up.
    const retry = setInterval(() => {
      if ([...almanacCore().snap().claims.values()].some((c) => !c.settled)) soon();
    }, RETRY_MS);
    soon();
    return () => {
      stop();
      clearTimeout(timer);
      clearInterval(retry);
    };
  }, []);
  useEffect(() => {
    if (online) run.current();
  }, [online]);
}

/** "Now walking: Greenwater Path" on the phone that did not switch. */
function useSwitchToast(): void {
  const { state, people, ready } = useSnap();
  const { activePathId, pickedAt, pickedBy } = state;
  const known = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const before = known.current;
    known.current = pickedAt ?? 0;
    if (before === null || !pickedAt || pickedAt <= before || !people.me || pickedBy === people.me.id) return;
    if (almanacCore().ports().now() - pickedAt > FRESH_SWITCH_MS) return;
    const path = pathById(activePathId);
    if (path) toast(t('paths.switched', { path: path.title }), { icon: path.icon, key: 'almanac-path' });
  }, [ready, activePathId, pickedAt, pickedBy, people.me]);
}
