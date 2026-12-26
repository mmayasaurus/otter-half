// How in sync the two of you were, and up to three pairs worth a sentence (spec 3.7).
import { useEffect, useRef, useState } from 'react';
import { Waves } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, cx } from '@/core/ui';
import { leaveTo } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, Meter, SummaryCard, partySfx } from '@/kits/party-stage-kit';
import { NO_SPLITS } from '../content/followups';
import { POOLS } from '../content/pools';
import { usePair } from '../hooks/usePair';
import type { SplitSession, SplitSummary } from '../logic/types';

const FILL_MS = 1500;

/** The meter fills one match at a time, once. It follows the clock, so a slow phone skips ahead instead of dragging on. */
function useFilled(same: number, fresh: boolean): number {
  const reduced = useReducedMotion();
  const [n, setN] = useState(() => (fresh && !reduced ? 0 : same));
  const from = useRef<number | null>(null);
  useEffect(() => {
    if (n >= same) return undefined;
    from.current ??= performance.now();
    const began = from.current;
    const each = FILL_MS / Math.max(same, 8);
    const id = setTimeout(() => {
      setN(Math.min(same, Math.max(n + 1, Math.floor((performance.now() - began) / each))));
      partySfx.pop();
    }, Math.max(0, began + (n + 1) * each - performance.now()));
    return () => clearTimeout(id);
  }, [n, same]);
  return n;
}

export function SplitResult(p: {
  session: SplitSession; summary: SplitSummary; result: FinishResult | undefined; fresh: boolean;
  onAnother: (() => void) | undefined;
  later: (index: number, text: string) => { onTellMeLater: () => void; done: boolean };
}) {
  const nav = useNav();
  const { summary } = p;
  const { other, seat } = usePair();
  const { pairs } = p.session.steps[0]!;
  const [all, setAll] = useState(false);
  const filled = useFilled(summary.same, p.fresh);
  const [mine, theirs] = seat === 0 ? [summary.x, summary.y] : [summary.y, summary.x];
  const said = (picks: string, i: number): string | null => (picks[i] === 'L' ? pairs[i]!.lt : picks[i] === 'R' ? pairs[i]!.rt : null);
  const noSplit = summary.talk.length === 1 && mine[summary.talk[0]!] === theirs[summary.talk[0]!];
  const back = p.result?.returnTo ?? p.session.launch?.returnTo;
  const primary = back ? { label: 'Back to Moonpath', onPress: () => leaveTo(back) }
    : p.onAnother ? { label: 'Another storm', onPress: p.onAnother }
      : { label: 'Done', onPress: () => nav.go('/', { replace: true }) };

  return (
    <>
      <SummaryCard title={`In sync on ${summary.same} of ${pairs.length}.`} lines={summary.skipped > 0 ? [`${summary.skipped} slipped by.`] : []}
        rewards={p.result && (p.result.shells > 0 || p.result.pearls > 0) ? { shells: p.result.shells, pearls: p.result.pearls } : undefined}
        primary={primary} secondary={{ label: all ? 'Hide the list' : `See all ${pairs.length}`, onPress: () => setAll((v) => !v) }}>
        <Meter value={filled} of={pairs.length} label="in sync" />
      </SummaryCard>

      {all ? (
        <Card padded={false}>
          <ol className="divide-y divide-line">
            {pairs.map((pair, i) => {
              const [m, t] = [said(mine, i), said(theirs, i)];
              const same = m !== null && m === t;
              return (
                <li key={i} className="px-4 py-3">
                  <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.08em] text-ink-3">{pair.title}</p>
                  {same ? (
                    <p className="mt-0.5 flex items-center justify-between gap-3 font-semibold leading-snug">
                      <span>{m}</span><span className="flex flex-none items-center gap-1.5 text-sm font-extrabold text-primary"><Waves size={16} aria-hidden="true" />same</span>
                    </p>
                  ) : (
                    <p className="mt-0.5 leading-snug">
                      You: <b className={cx(!m && 'font-normal text-ink-2')}>{m ?? 'slipped by'}</b> · {other.name}: <b className={cx(!t && 'font-normal text-ink-2')}>{t ?? 'slipped by'}</b>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}

      {summary.talk.map((i) => {
        const pair = pairs[i]!;
        const more = p.later(i, `${pair.lt} or ${pair.rt}: what tipped it?`);
        return (
          <section key={i} aria-label={pair.title} data-talk="">
            <div className="rounded-t-card bg-primary-soft px-4 pb-6 pt-3.5 text-ink">
              <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.08em] text-ink-2">{pair.title}</p>
              {noSplit ? <p className="mt-1 leading-snug">You both picked <b>{said(mine, i)}</b></p> : (
                <p className="mt-1 leading-snug">You: <b>{said(mine, i)}</b> · {other.name}: <b>{said(theirs, i)}</b></p>
              )}
            </div>
            <div className="-mt-4">
              <FollowUp text={noSplit ? NO_SPLITS : POOLS.find((q) => q.id === pair.pool)?.talk ?? 'What tipped it?'} onTellMeLater={more.onTellMeLater} laterDone={more.done} />
            </div>
          </section>
        );
      })}
    </>
  );
}
