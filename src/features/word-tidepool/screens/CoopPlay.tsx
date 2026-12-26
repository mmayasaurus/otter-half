import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { celebrate, sfx, useReducedMotion } from '@/core/fx';
import { notify, useMySetting } from '@/core/services';
import { now } from '@/core/sdk';
import { Button, confirmDialog, formatClock, PartnerGate, Screen } from '@/core/ui';
import { useDictionary, useLexicon, recordFind } from '@/kits/word-kit';
import { PuzzleShimmer } from '@/kits/word-duo-kit';
import { useWordToast, type TraceHighlight } from '@/kits/word-play-kit';
import { Kelp } from '../components/art';
import { Drained, Gate } from '../components/Gate';
import { Options } from '../components/Options';
import { StarMeter } from '../components/StarMeter';
import { Table, useDevWords, type Caught, type Repeat } from '../components/Table';
import { ASKS_PER_ROUND, BOARDS, ID, noticeKey, SETTING } from '../config';
import { fill, TOAST } from '../data/copy';
import { extra } from '../hooks/boards';
import { useHere } from '../hooks/useHere';
import { useDive, usePool, type PoolView } from '../hooks/usePool';
import { gridOf } from '../logic/boards';
import { remainingByLength } from '../logic/coop';
import { judge } from '../logic/round';
import { findPath } from '../logic/trace';
import type { BoardPayload } from '../logic/types';
import { dipIsOver } from '../logic/views';
import { askedOf } from '../components/Round';

const FLASH_MS = 600;

export function CoopPlay({ poolId }: { poolId: string }) {
  const nav = useNav();
  const view = usePool(poolId);
  const { pool, loading, myDip } = view;
  const over = pool?.status === 'closed' || dipIsOver(myDip);
  useEffect(() => {
    if (over) nav.go(`/coop/${poolId}/result`, { replace: true });
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title={pool?.name ?? 'Clear the Pool'} subtitle={pool ? `${BOARDS[pool.board].label} · Clear the Pool` : undefined} back={() => nav.go('/')} actions={<Options />}>
      <PartnerGate>
        {!pool ? (loading ? <PuzzleShimmer /> : <Drained />) : over ? null : <Gate handle={view.handle}>{(_, board) => board && <Water poolId={poolId} view={view} board={board} />}</Gate>}
      </PartnerGate>
    </Screen>
  );
}

function Water({ poolId, view, board }: { poolId: string; view: PoolView; board: BoardPayload }) {
  const nav = useNav();
  const still = useReducedMotion();
  const toast = useWordToast();
  const { dict } = useDictionary();
  const { entries } = useLexicon();
  const { me, partner, partnerHere, net, words, score, dimmed, solution, pending, claim, saveDip, myDip, pool } = view;
  const [inside, setInside] = useState(false);
  const [turns, setTurns] = useState(0);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [confirmEarly] = useMySetting(SETTING.confirmEndEarly, true);
  const { leftMs, calm } = useDive(view, inside);
  const spent = leftMs !== null && leftMs <= 0;
  const seconds = leftMs === null ? Infinity : Math.ceil(leftMs / 1000);
  const mark = [10, 30, 60].find((s) => seconds <= s);
  useHere('coop', poolId);
  useDevWords(dict, board);

  const asked = useMemo(() => askedOf(unknown, entries, me.id), [unknown, entries, me.id]);
  const latest = useRef({ words, asked });
  useEffect(() => {
    latest.current = { words, asked };
  });

  // A word of theirs lands while I am here: show where it ran.
  const [flash, setFlash] = useState<TraceHighlight | null>(null);
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const theirs = net.filter((f) => f.by !== me.id);
    const fresh = known.current && theirs.find((f) => !known.current!.has(f.w));
    known.current = new Set(theirs.map((f) => f.w));
    if (!fresh || !inside) return;
    const path = solution?.paths.get(fresh.w) ?? findPath(board, fresh.w);
    if (path) setFlash({ id: fresh.w, path: [...path], owner: fresh.by, tone: 'live' });
    sfx.play('pop', { volume: 0.3 });
  }, [net, me.id, inside, solution, board]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const trace = useCallback((path: number[]): Caught | Repeat | 'bad' | void => {
    if (!dict) return;
    const { words: seen, asked: used } = latest.current;
    const verdict = judge(path, { dict, grid: gridOf(board), minLength: board.minLength, seen, at: now(), startedAt: 0, endsAt: null });
    if (verdict.type === 'ignore') return;
    if (verdict.type === 'accept') {
      latest.current.words = new Set([...seen, verdict.word]);
      void extra('netting a word', () => claim(verdict.word));
      if (verdict.deep) {
        toast.say('deep-find', fill(TOAST.deep, { word: verdict.word.toUpperCase() }));
        void recordFind(verdict.word, ID);
      }
      return { word: verdict.word, points: verdict.points };
    }
    if (verdict.reason === 'repeat') {
      toast.say('repeat', TOAST.repeat);
      return { repeat: verdict.word };
    }
    if (verdict.reason === 'too-short') toast.say('short', TOAST.short[board.kind]);
    else {
      toast.say('unknown', TOAST.unknown, verdict.canVouch && used.length < ASKS_PER_ROUND ? { word: verdict.word, moduleId: ID } : undefined);
      if (verdict.canVouch) setUnknown((u) => (u.includes(verdict.word) ? u : [...u, verdict.word]));
    }
    return 'bad';
  }, [dict, board, claim, toast]);

  const dive = (): void => {
    setInside(true);
    sfx.play('splash');
    void extra('the first dip', async () => {
      await saveDip({ spentMs: myDip?.spentMs ?? 0, done: false, calm });
      await notify.clear(noticeKey('coop', poolId, me.id));
    });
  };
  const surface = async (): Promise<void> => {
    if (confirmEarly) {
      const sure = await confirmDialog({
        title: 'Done with this pool?', body: calm ? 'You can still see it, but not net anything more.' : 'The rest of your dive time is given back to the sea.',
        confirmLabel: "I'm done", cancelLabel: 'Keep going',
      });
      if (!sure) return;
    }
    await saveDip({ done: true });
  };

  const left = solution ? remainingByLength(solution.common, words) : [];
  const gone = solution !== null && solution.common.length > 0 && left.length === 0;
  useEffect(() => {
    if (gone && !still) celebrate('confetti');
  }, [gone, still]);

  return (
    <div data-testid="coop">
      <Table
        board={board} turns={turns} onSwirl={() => setTurns((t) => (t + 1) % 4)} onTrace={trace} total={score} concealed={!inside} locked={spent} dimmed={inside ? dimmed : undefined}
        highlights={flash ? [flash] : undefined} emptyText="The shared net is empty."
        items={net.map((f) => ({ word: f.w, by: f.by, score: f.pts, deep: dict?.isDeepFind(f.w) }))}
        hud={
          <div className="flex flex-col gap-2">
            <p className="sr-only" aria-live="polite">{inside && mark ? `${mark} seconds of your dive left` : ''}</p>
            <StarMeter score={score} max={pool?.max ?? board.maxCommonScore} loud={inside} />
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
              {leftMs === null ? <span className="text-ink-2">Calm water, no clock</span> : <span role="timer" className="nums font-bold" data-testid="dive-left">{formatClock(Math.ceil(leftMs / 1000) * 1000)} left</span>}
              <span className="text-ink-2" role="status">{partnerHere ? `${partner?.name} is in the pool` : `${partner?.name ?? 'Your partner'} is ashore`}</span>
            </div>
          </div>
        }
        extra={
          <div className="flex flex-wrap items-center gap-1.5 text-sm" aria-label="Still out there" role="group">
            <span className="font-bold text-ink-2">Still out there</span>
            {left.map(([length, count]) => <span key={length} className="nums rounded-pill bg-surface-2 px-2 py-0.5" aria-label={`${count} of ${length} letters`}><b>{length}</b> · {count}</span>)}
            {pending.length > 0 && <span className="rounded-pill border-2 border-dashed border-line-strong px-2 text-ink-2">{pending.length} to be netted when you are back online</span>}
          </div>
        }
        cover={
          <>
            <Kelp parted={inside} still={still} />
            {!inside && (
              <div className="absolute inset-x-0 top-0 grid aspect-square place-items-center p-4">
                <div className="rounded-card bg-surface p-4 text-center shadow-card">
                  <p className="font-display text-lg font-bold">One shared net</p>
                  <p className="mb-3 text-sm text-ink-2 text-balance">{calm ? 'Take all the time you like.' : `Your dive clock only runs while you are in here. ${formatClock(leftMs ?? 0)} to spend.`}</p>
                  <Button block onClick={dive}>{calm ? 'Wade in' : 'Dive in'}</Button>
                </div>
              </div>
            )}
          </>
        }
        buttons={
          <>
            <Button variant="secondary" onClick={() => nav.go('/')}>Surface</Button>
            <Button variant="secondary" disabled={!inside} onClick={() => void surface()}>I'm done</Button>
          </>
        }
      />
    </div>
  );
}
