// "For you": what the partner has left, as bubbles (spec 3.1.2, 4.1). A gift, never a debt.
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Section, Skeleton, cx } from '@/core/ui';
import { partySfx, SealedBubble } from '@/kits/party-stage-kit';
import { openLink } from '../links';
import { badgeText, VISIBLE_BUBBLES, type Stack, type StackBubble } from '../model/stack';
import { STACK } from '../strings';
import { DropletRing, PRESS, useMotion } from './common';

/** What Home showed last in this page session, to notice that something has been cleared since. */
let lastShown: { total: number; counts: Map<string, number> } | null = null;
const SETTLE_MS = 350; // sessions arrive a moment after the first paint; judge the picture once it is still

function usePop(stack: Stack, ready: boolean): string | null {
  const [popped, setPopped] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const before = lastShown;
      lastShown = { total: stack.total, counts: new Map(stack.bubbles.map((b) => [b.id, b.count])) };
      if (!before || stack.total >= before.total) return;
      const gone = [...before.counts].find(([id, n]) => (lastShown!.counts.get(id) ?? 0) < n)?.[0] ?? null;
      partySfx.pop();
      haptics.light();
      if (stack.total === 0) sfx.play('splash', { volume: 0.5, delay: 0.12 });
      setPopped(gone);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [stack, ready]);
  useEffect(() => {
    if (!popped) return;
    const timer = setTimeout(() => setPopped(null), 700);
    return () => clearTimeout(timer);
  }, [popped]);
  return popped;
}

/** Says the newest value at most once every five seconds. */
function useCalm(text: string, ms = 5000): string {
  const [said, setSaid] = useState(text);
  const at = useRef(0);
  useEffect(() => {
    if (text === said) return;
    const timer = setTimeout(() => { at.current = performance.now(); setSaid(text); }, Math.max(0, at.current + ms - performance.now()));
    return () => clearTimeout(timer);
  }, [text, said, ms]);
  return said;
}

function BubbleCell({ bubble, index, popped }: { bubble: StackBubble; index: number; popped: boolean }) {
  const motion = useMotion();
  const badge = badgeText(bubble.count);
  return (
    <li className={cx('flex', motion('sb-rise'))} style={{ animationDelay: `${index * 40}ms` }}>
      <button type="button" aria-label={bubble.a11y} data-bubble={bubble.id} onClick={() => { haptics.tap(); openLink(bubble.top.link); }}
        className={cx('flex w-full flex-col items-center rounded-control px-1 py-2 text-center', PRESS)}>
        <span aria-hidden="true" className="relative flex">
          <SealedBubble state={bubble.top.kind === 'reveal' ? 'both' : 'theirs'} size="md" />
          <span className="absolute inset-0 grid place-items-center pb-1.5 text-[1.65rem] leading-none">{bubble.glyph}</span>
          {badge && (
            <span data-badge="" className="nums absolute -right-1.5 -top-1 grid h-6 min-w-6 place-items-center rounded-pill bg-primary px-1.5 text-xs font-extrabold text-primary-ink ring-2 ring-bg">{badge}</span>
          )}
          {popped && <DropletRing className="inset-0" />}
        </span>
        <span aria-hidden="true" className="mt-1.5 line-clamp-2 text-sm font-bold leading-tight text-ink">{bubble.title}</span>
        <span aria-hidden="true" className="mt-0.5 text-xs font-semibold leading-tight text-ink-2">{bubble.label}</span>
      </button>
    </li>
  );
}

export function StackGrid({ stack, loading }: { stack: Stack; loading: boolean }) {
  const motion = useMotion();
  const [all, setAll] = useState(false);
  const popped = usePop(stack, !loading);
  const said = useCalm(loading ? '' : stack.headline);
  const rest = stack.bubbles.length - VISIBLE_BUBBLES;
  const shown = all || rest <= 0 ? stack.bubbles : stack.bubbles.slice(0, VISIBLE_BUBBLES);
  const vanished = popped !== null && !stack.bubbles.some((b) => b.id === popped);

  return (
    <Section title={STACK.heading} data-section="stack">
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      {loading ? (
        <div className="grid grid-cols-3 gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="mx-auto size-[4.5rem] rounded-pill" />)}
        </div>
      ) : (
        <div className="relative">
          <p data-headline="" aria-hidden="true" key={stack.total === 0 ? 'none' : 'some'} className={cx('text-ink-2', stack.total === 0 && motion('sb-fade'))}>{stack.headline}</p>
          {vanished && <DropletRing className="left-10 top-3" />}
          {shown.length > 0 && (
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(max(5.75rem,30%),1fr))] gap-1">
              {shown.map((b, i) => <BubbleCell key={b.id} bubble={b} index={i} popped={popped === b.id} />)}
              {shown.length < stack.bubbles.length && (
                <li className="flex">
                  <button type="button" aria-label={STACK.moreA11y(rest)} onClick={() => setAll(true)}
                    className={cx('grid w-full min-h-24 place-items-center rounded-control border-2 border-dashed border-line-strong px-2 text-sm font-bold text-ink-2', PRESS)}>
                    {STACK.more(rest)}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </Section>
  );
}
