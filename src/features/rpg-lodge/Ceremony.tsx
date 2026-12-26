// A new level: the bay lights up, the new thing is there, and both names go on the plaque.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { celebrate, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, cx, useOverlayLayer } from '@/core/ui';
import { RopewalkScene } from '@/kits/rpg-art-world';
import { rpgHaptics, rpgSfx } from '@/kits/rpg-ui';
import { RopeMark } from './bits';
import { CEREMONY } from './chatter';
import { useLodge } from './lodge';
import type { Levels } from './lodge';
import { byOf, plaquesFor } from './model';
import { useDoneBy } from './Plaque';
import { levelNews } from './seen';
import type { LevelNews } from './seen';
import { UseIt } from './StationSheet';
import { T, itemLabel, say } from './strings';

const CHANGE_MS = 500;
const CARD_MS = 900;

function Ceremony({ news, before, onDone }: { news: LevelNews[]; before: Levels; onDone(): void }): ReactNode {
  const { stations, plaques, levels, seats } = useLodge();
  const doneBy = useDoneBy();
  const calm = useReducedMotion();
  const [step, setStep] = useState<0 | 1 | 2>(calm ? 2 : 0);
  const panel = useRef<HTMLDivElement>(null);
  const lovely = useRef<HTMLButtonElement>(null);
  const cheered = useRef(false);
  useOverlayLayer({ active: true, onClose: onDone, panel });

  useEffect(() => {
    if (calm) return undefined;
    rpgSfx.knot();
    const timers = [setTimeout(() => setStep((s) => (s === 0 ? 1 : s)), CHANGE_MS), setTimeout(() => setStep(2), CARD_MS)];
    return () => timers.forEach(clearTimeout);
  }, [calm]);
  useEffect(() => {
    if (step === 0 || cheered.current) return;
    cheered.current = true;
    rpgSfx.levelUp();
    rpgHaptics.levelUp();
    if (!calm) celebrate('stars');
  }, [step, calm]);
  useEffect(() => { if (step === 2) lovely.current?.focus({ preventScroll: true }); }, [step]);

  return createPortal(
    <div
      ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lodge-ceremony" data-tone="adventure"
      className={cx('fixed inset-0 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-bg px-4 py-6 outline-none transition-opacity starting:opacity-0', calm ? 'duration-200' : 'duration-300')}
      style={{ zIndex: 'var(--oh-z-sheet)' }} data-testid="ceremony"
    >
      <div className="w-full max-w-md flex-none overflow-hidden rounded-card shadow-card" aria-hidden="true">
        <RopewalkScene stations={step === 0 ? before : levels} guests={seats.map((l) => l.art)} still={calm} {...(news[0] && !calm ? { highlight: news[0].stationId } : {})} />
      </div>
      <div className={cx('w-full max-w-md flex-none rounded-card bg-surface p-4 shadow-card', step < 2 ? 'invisible' : !calm && 'transition duration-500 ease-squish starting:translate-y-8 starting:opacity-0')} key={step < 2 ? 'wait' : 'card'}>
        <div id="lodge-ceremony" className="flex flex-col gap-3">
          {news.map((n) => {
            const view = stations?.find((s) => s.id === n.stationId);
            const by = byOf(plaquesFor(plaques, n.stationId, n.to));
            return (
              <div key={n.stationId}>
                <h2 className="font-display text-xl leading-tight font-semibold">{say(T.notch, { station: view?.name ?? itemLabel(n.stationId), n: n.to })}</h2>
                <p className="mt-1 leading-snug">{CEREMONY[n.stationId][(n.to - 2) as 0 | 1 | 2 | 3]}</p>
                {view && view.level === n.to && <p className="mt-1.5 leading-snug font-bold">{say(T.nowGives, { gives: view.gives })}</p>}
                <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-ink-2"><RopeMark both={by.length > 1} /><span className="min-w-0 wrap-anywhere">{doneBy(n.to, by)}</span></p>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <Button ref={lovely} block size="lg" onClick={onDone}>{say(T.lovely)}</Button>
          {news.length === 1 && news[0] && <UseIt id={news[0].stationId} onLeave={onDone} />}
        </div>
      </div>
      {step < 2 && <Button variant="ghost" className="absolute right-4 bottom-6" onClick={() => setStep(2)}>{say(T.skip)}</Button>}
    </div>,
    document.body,
  );
}

/** Shows what went up since this member last looked, once. Anything newer waits for its own turn. */
export function CeremonyHost(): ReactNode {
  const nav = useNav();
  const { seen, levels, mark } = useLodge();
  const [show, setShow] = useState<{ news: LevelNews[]; before: Levels } | null>(null);
  const news = levelNews(seen, levels);
  const here = nav.path === '/' || nav.path.startsWith('/s/');
  const atRoot = nav.path === '/';
  const due = !show && here && news.length > 0;
  const { go: goIn } = nav;
  useEffect(() => {
    if (!due) return;
    // a station sheet closes under the ceremony, with whatever was still on its steppers
    if (!atRoot) { goIn('/', { replace: true }); return; }
    setShow({ news, before: { ...levels, ...Object.fromEntries(news.map((n) => [n.stationId, n.from])) } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, atRoot]);
  // Watched already: on my other phone, or here a moment before a reload. The document can show its older self until
  // the waiting write is back on top of it, so what is on screen follows the document and not the first look at it.
  if (show && show.news.every((n) => (seen?.levels[n.stationId] ?? 1) >= n.to)) setShow(null);
  const done = useCallback(() => {
    if (!show) return;
    mark({ levels: Object.fromEntries(show.news.map((n) => [n.stationId, n.to])) });
    setShow(null);
  }, [show, mark]);
  return show && <Ceremony key={show.news.map((n) => `${n.stationId}${n.to}`).join()} news={show.news} before={show.before} onDone={done} />;
}
