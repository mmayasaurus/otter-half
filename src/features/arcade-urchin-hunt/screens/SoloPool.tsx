// /solo/:size — one pool alone. Saved as it goes; a cleared one may be a new personal best.
import { useEffect, useRef, useState } from 'react';
import { db, now, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { stats } from '@/core/services';
import { Badge, Button, Card, Currency, formatDuration } from '@/core/ui';
import { ArcadeShell, newSeed, rewardMoment } from '@/kits/arcade-kit';
import type { ComfortLevel, RewardGrant } from '@/kits/arcade-kit';
import { CLEAR_LINES, CLEAR_WITH_OUCH_LINES, TEXT, WASH_CHOPPY_LINES, WASH_LINES } from '../content/copy';
import { POOL_HOW_TO } from '../content/howto';
import { GAME, RECORDS, soloRecordId, type RecordDoc } from '../data/docs';
import { useSoloRun } from '../data/useSoloRun';
import type { SoloSave } from '../data/useSoloSave';
import { fillLine, pickLine, poolName } from '../logic/names';
import { ouchCount } from '../logic/pool';
import { OUCH_LIMIT, SIZE_NAMES, SPECS, type PoolSize } from '../logic/spec';
import { PoolPlay } from '../ui/PoolPlay';
import { RunHud } from '../ui/RunHud';
import { BoardSettings } from '../ui/Settings';
import { useTouch } from '../ui/people';

export function limitFor(comfort: ComfortLevel): number {
  return comfort === 'choppy' ? 1 : OUCH_LIMIT;
}

/** A dip with an ouch in it was not a choppy one: it goes on under the usual limit instead of ending at once. */
export function comfortToResume(save: SoloSave, comfort: ComfortLevel): ComfortLevel {
  return comfort === 'choppy' && save.ouchCells.length > 0 ? 'rolling' : comfort;
}

export function endLine(cleared: boolean, ouches: number, limit: number, seed: number): string {
  const lines = cleared ? (ouches > 0 ? CLEAR_WITH_OUCH_LINES : CLEAR_LINES) : limit === 1 ? WASH_CHOPPY_LINES : WASH_LINES;
  return fillLine(pickLine(lines, seed, 'end'), { name: poolName(seed) });
}

/** Stores a cleared pool if it beats my best; resolves with the time to beat, if there was one. */
async function keepBest(meId: string, size: PoolSize, run: { ms: number; ouches: number; comfort: ComfortLevel }): Promise<{ best: boolean; before?: number }> {
  await db.load(RECORDS);
  const id = soloRecordId(meId, size);
  const before = db.get<RecordDoc>(RECORDS, id)?.data.ms;
  const best = before === undefined || run.ms < before;
  if (best) await db.set(RECORDS, id, { ...run, at: now() } as unknown as Json);
  return { best, before };
}

export function SoloPool({ size }: { size: PoolSize }) {
  const nav = useNav();
  const me = useMe();
  const touch = useTouch();
  const [seed] = useState(newSeed);
  const [paused, setPaused] = useState(false);
  /** The comfort of the first dip holds until the next pool. */
  const [started, setStarted] = useState<ComfortLevel | null>(null);
  const comfort = started ?? touch.comfort;
  const limit = limitFor(comfort);
  const run = useSoloRun({ slot: `free-${size}`, spec: size, seed, ouchLimit: limit, paused });
  const lock = (): void => setStarted((s) => s ?? touch.comfort);

  const { saved, resume, state, status, key } = run;
  const ready = !saved.loading;
  const looked = useRef(false);
  useEffect(() => {
    if (!ready || looked.current) return;
    looked.current = true;
    if (!saved.save) return;
    setStarted(comfortToResume(saved.save, touch.comfort));
    resume(saved.save);
  }, [ready, saved.save, resume, touch.comfort]);
  const begun = state !== null;

  const [end, setEnd] = useState<{ key: string; ms: number; ouches: number; best?: boolean; before?: number; rewards: RewardGrant[] } | null>(null);
  const ended = useRef('');
  useEffect(() => {
    if (!state || status === 'open' || ended.current === key) return;
    ended.current = key;
    const ms = run.clock.read();
    const ouches = ouchCount(state);
    setEnd({ key, ms, ouches, rewards: [] });
    if (status !== 'cleared') return;
    void (async () => {
      const kept = await keepBest(me.id, size, { ms, ouches, comfort });
      setEnd((e) => (e?.key === key ? { ...e, ...kept } : e));
      await stats.record(GAME, { result: 'done', vs: 'solo', mode: `solo-${size}` });
      const rewards = await rewardMoment('run.first-of-day', { gameId: GAME });
      setEnd((e) => (e?.key === key ? { ...e, rewards } : e));
    })().catch((error: unknown) => console.warn('urchin hunt: keeping a solo pool failed', error));
  }, [state, status, key, run.clock, me.id, size, comfort]);

  const back = (): void => nav.go('/solo', { replace: true });
  const again = (): void => {
    setEnd(null);
    setStarted(null);
    run.fresh(newSeed());
    setPaused(false);
  };
  const cleared = status === 'cleared';
  const over = end?.key === key && status !== 'open' ? end : null;
  const shells = over?.rewards.reduce((n, r) => n + r.shells, 0) ?? 0;

  return (
    <ArcadeShell
      gameId={GAME} paused={paused} onPausedChange={(next) => setPaused(next && status === 'open')} onQuit={back} howTo={POOL_HOW_TO} onRestart={again} wakeLock saved
      settings={<BoardSettings note={begun ? 'This pool is kept as you go. Leave whenever, it will be here. A new ouch limit starts with the next one.' : undefined} />}
      hud={<RunHud run={run} spec={size} limit={limit} comfort={comfort} paused={paused} />}
    >
      {ready && (
        <PoolPlay
          title={SIZE_NAMES[size]} spec={SPECS[size]} boardKey={key} seed={run.seed} state={state} last={run.last} limit={limit}
          ending={status === 'open' ? undefined : status} paused={paused} touch={touch} hints={touch.comfort === 'calm'}
          line={over ? null : begun ? poolName(run.seed) : TEXT.firstDip}
          onFirst={(cell) => { lock(); run.begin(cell); }} onDip={(cells, tapped) => { lock(); run.dip(cells, tapped); }} onKelp={run.kelp} onHint={run.addHint}
          footer={over && (
            <Card data-testid="uh-end" data-outcome={status}>
              <div className="flex flex-col gap-3 text-center">
                <div>
                  <p className="font-display text-xl">{poolName(run.seed)}</p>
                  <p className="text-ink-2" data-testid="uh-end-line">{endLine(cleared, over.ouches, limit, run.seed)}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="font-display text-2xl nums">{formatDuration(over.ms, 'clock', 'floor')}</span>
                  <Badge tone="neutral">{over.ouches === 0 ? 'No ouches' : over.ouches === 1 ? '1 ouch' : `${over.ouches} ouches`}</Badge>
                  {over.best && <Badge tone="good">{over.before === undefined ? 'First best' : 'New best'}</Badge>}
                  {cleared && over.best === false && over.before !== undefined && <Badge tone="neutral">Best {formatDuration(over.before, 'clock', 'floor')}</Badge>}
                  {shells > 0 && <Currency kind="shells" amount={shells} signed size="sm" />}
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={back}>Back</Button>
                  <Button className="flex-1" size="lg" onClick={again} data-testid="uh-again">Dip again</Button>
                </div>
              </div>
            </Card>
          )}
        />
      )}
    </ArcadeShell>
  );
}
