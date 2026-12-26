// Taking things apart: the question, the work (one after another), and what came of it. It outlives the screen that asked,
// because the thing on that screen is gone by the time there is something to show.
import { createContext, use, useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, confirmDialog, Sheet } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import type { ItemInstance } from '@/kits/rpg-engine';
import { ItemIcon } from '@/kits/rpg-art';
import { rpg, RpgError } from '@/kits/rpg-save';
import { explain } from '../actions';
import { BREAK_LINES, COPY, pick, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { addCounts, EXTRA_LINE_LEVEL, LINE, viewItem } from '../logic/adapt';
import type { Counts } from '../logic/adapt';
import { GainChips } from './bits';

export interface BreakDownApi {
  /** "3 of 7" while it works, else null. */
  progress: { i: number; n: number } | null;
  /** Asks first. Answers with the uids that are gone, or null when the question was turned down. */
  start(items: ItemInstance[]): Promise<string[] | null>;
}
const BreakDownContext = createContext<BreakDownApi | null>(null);
export function useBreakDown(): BreakDownApi {
  const api = use(BreakDownContext);
  if (!api) throw new Error('useBreakDown needs BreakDownProvider');
  return api;
}

/** Somebody else was faster, or it left the bag: skip it and go on. */
const SKIP = new Set(['not-yours', 'not-found', 'stale', 'invalid']);

export interface Outcome { gone: ItemInstance[]; mats: Counts; skipped: number; stopped: boolean }
export async function takeApart(items: ItemInstance[], o: { extraLine: boolean; me: string; onEach(i: number): void; onError(err: unknown): void }): Promise<Outcome> {
  const out: Outcome = { gone: [], mats: {}, skipped: 0, stopped: false };
  for (const [i, item] of items.entries()) {
    o.onEach(i + 1);
    try {
      const got = await rpg.breakDown(item.uid);
      out.gone.push(item);
      out.mats = addCounts(out.mats, got.mats ?? {});
    } catch (err) {
      if (err instanceof RpgError && SKIP.has(err.reason)) { out.skipped += 1; continue; }
      o.onError(err);
      out.stopped = true;
      return out;
    }
    if (!o.extraLine) continue;
    try {
      // the Lodge's promise at Workbench 5; the kit's own price list knows nothing of stations
      await rpg.grant({ mats: { [LINE]: 1 } }, `bench5.${item.uid}`, { to: o.me });
      out.mats = addCounts(out.mats, { [LINE]: 1 });
    } catch (err) {
      o.onError(err);
      out.stopped = true;
      return out;
    }
  }
  return out;
}

export function BreakDownProvider({ children }: { children: ReactNode }) {
  const { c, me, workbench } = useGear();
  const reduced = useReducedMotion();
  const [progress, setProgress] = useState<BreakDownApi['progress']>(null);
  const [result, setResult] = useState<Outcome | null>(null);
  const [open, setOpen] = useState(false);
  useHold(open || progress !== null);

  const start = useCallback(async (items: ItemInstance[]): Promise<string[] | null> => {
    const gifts = items.filter((i) => i.giftedBy !== undefined);
    const about = gifts.length === 1 ? say(COPY.confirmGift, { item: viewItem(gifts[0]!, c).name }) : gifts.length ? say(COPY.confirmGifts, { n: gifts.length }) : '';
    const yes = await confirmDialog({
      title: say(COPY.confirmBreak, { n: items.length }), body: about ? `${about} ${COPY.confirmBody}` : COPY.confirmBody,
      confirmLabel: COPY.confirmYes, cancelLabel: COPY.confirmNo, danger: true, tone: 'adventure',
    });
    if (!yes) return null;
    setProgress({ i: 1, n: items.length });
    const out = await takeApart(items, { me, extraLine: workbench >= EXTRA_LINE_LEVEL, onEach: (i) => setProgress({ i, n: items.length }), onError: explain });
    setProgress(null);
    if (out.gone.length || out.skipped) {
      setResult(out);
      setOpen(true);
      if (out.gone.length) {
        sfx.play('slide');
        sfx.play('coin', { delay: 0.4 });
        haptics.light();
      }
    }
    return out.gone.map((i) => i.uid);
  }, [c, me, workbench]);
  const api = useMemo<BreakDownApi>(() => ({ progress, start }), [progress, start]);

  return (
    <BreakDownContext value={api}>
      {children}
      <Sheet open={open} onClose={() => setOpen(false)} title={COPY.gained} tone="adventure" footer={<Button block onClick={() => setOpen(false)}>{COPY.lovely}</Button>}>
        {result && (
          <div className="flex flex-col items-center gap-4 pb-2 text-center" data-testid="broken">
            {result.gone.length > 0 && (
              <>
                <div className="relative grid min-h-24 w-full place-items-center">
                  {!reduced && (
                    <div className="absolute inset-0 flex flex-wrap content-center justify-center gap-1.5" aria-hidden="true">
                      {result.gone.map((i, at) => (
                        <span key={i.uid} className="gear-a-unravel" style={{ animationDelay: `${120 + at * 40}ms` }}>
                          <ItemIcon baseId={i.baseId} art={viewItem(i, c).art} rarity={i.rarity} size={40} />
                        </span>
                      ))}
                    </div>
                  )}
                  <GainChips mats={result.mats} c={c} drop={!reduced} wait={300 + result.gone.length * 40} />
                </div>
                <p className="font-display text-lg leading-snug">{pick(BREAK_LINES, result.gone[0]!.uid)}</p>
              </>
            )}
            {result.skipped > 0 && <p className="text-ink-2">{say(COPY.skipped, { n: result.skipped })}</p>}
            {result.stopped && <p className="text-ink-2">{COPY.stopped}</p>}
          </div>
        )}
      </Sheet>
    </BreakDownContext>
  );
}
