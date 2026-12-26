// The signature moment: a kelp curtain, 3-2-1, both results at once, then the verdict (spec sections 8 and 9).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { celebrate, haptics, semitones, sfx, useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { useConnection, type Member } from '@/core/sdk';
import { Avatar, Button, Card, cx, IconButton } from '@/core/ui';
import { duoLine, LINES, S } from '../strings';
import type { SealedRevealCardProps, VerdictTone } from '../types';
import { KelpCurtain } from './KelpCurtain';
import { useDuoMembers } from './members';
import { OtterPeek, type PeekPose } from './OtterPeek';
import { isCovered, useRevealClock, useSettled, type RevealStage } from './reveal';
import { isLargeText } from './text';

export const QUICK_REVEAL_PREF = 'word-duo.quickReveal';

const VERDICT_CLASS: Record<VerdictTone, string> = {
  win: 'bg-shell-soft text-shell',
  loss: 'bg-surface-2 text-ink',
  draw: 'bg-together-soft text-together',
  together: 'bg-good-soft text-good',
  neutral: 'bg-surface-2 text-ink',
};

function pose(stage: RevealStage, tone: VerdictTone, meIsLeft: boolean): PeekPose {
  if (stage !== 'verdict') return isCovered(stage) ? 'peek' : 'open';
  if (tone === 'draw' || tone === 'together') return tone;
  if (tone === 'neutral') return 'open';
  return (tone === 'win') === meIsLeft ? 'left-wins' : 'right-wins';
}

function playVerdict(tone: VerdictTone, burst: boolean): void {
  if (tone === 'draw') {
    sfx.play('match');
    if (burst) celebrate('hearts');
  } else if (tone === 'together') {
    sfx.play('success');
    if (burst) celebrate('stars');
  } else sfx.play(tone === 'win' ? 'win' : 'pop');
}

/** What a screen reader would say for this piece of the page. */
function spoken(node: Node | null): string {
  if (!node) return '';
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return '';
  const label = node.getAttribute('aria-label') ?? node.getAttribute('alt');
  return ` ${label ?? [...node.childNodes].map(spoken).join('')} `;
}
const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** One above the other when asked, with large text, or when a side does not fit its column. */
function useStacked(asked: boolean): { stacked: boolean; box: Ref<HTMLDivElement> } {
  const box = useRef<HTMLDivElement>(null);
  const [tooNarrowAt, setTooNarrowAt] = useState(0);
  const [layout, setLayout] = useState({ width: 0, largeText: false });
  const stacked = asked || layout.largeText || (tooNarrowAt > 0 && layout.width <= tooNarrowAt);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = (): void => {
      const width = el.clientWidth;
      const largeText = isLargeText();
      setLayout((l) => (l.width === width && l.largeText === largeText ? l : { width, largeText }));
      const spills = [...el.querySelectorAll('[data-slot-body]')].some((s) => s.scrollWidth > s.clientWidth + 1);
      if (!stacked && spills) setTooNarrowAt(width);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    for (const slot of el.querySelectorAll('[data-slot-body]')) watcher.observe(slot);
    return () => watcher.disconnect();
  }, [stacked]);

  return { stacked, box };
}

function Slot({ member, name, stacked, ref, children }: { member: Member | null; name: string; stacked: boolean; ref: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <section aria-label={name} className="flex min-w-0 flex-col rounded-control border border-line bg-surface">
      <header className={cx('flex min-w-0 items-center gap-2 border-b border-line px-3 py-2', !stacked && 'justify-center')}>
        <Avatar member={member} size={24} decorative />
        <span className="min-w-0 truncate font-bold">{name}</span>
      </header>
      <div ref={ref} data-slot-body className={cx('flex min-w-0 grow flex-col items-center-safe justify-center p-3 text-center', stacked && 'overflow-x-auto')}>
        {children}
      </div>
    </section>
  );
}

export function SealedRevealCard({
  title, left, right, leftMember, rightMember, verdict, verdictTone = 'neutral', ready = true, instant = false, stack = false, footer, onDone,
}: SealedRevealCardProps) {
  const { me, partner } = useDuoMembers();
  const still = useReducedMotion();
  const { online } = useConnection();
  const [quickPref] = usePref(QUICK_REVEAL_PREF, false);
  const members = [leftMember ?? me, rightMember ?? partner] as const;
  const names = [members[0]?.name ?? 'You', members[1]?.name ?? 'Your partner'] as const;
  const meIsLeft = !me || members[1]?.id !== me.id;

  const clock = useRevealClock({
    ready,
    quick: instant || quickPref || still,
    onStage(stage, quick, run) {
      if (instant && run === 0) return; // looking something up again is quiet
      if (stage === '3' || stage === '2' || stage === '1') {
        sfx.play('tick', { pitch: semitones((3 - Number(stage)) * 3) });
        haptics.light();
      } else if (stage === 'parting') {
        sfx.play('whoosh');
        haptics.medium();
      } else if (stage === 'verdict') playVerdict(verdictTone, !still);
      else if (stage === 'open' && quick) haptics.light();
    },
  });
  const { stage } = clock;
  const covered = isCovered(stage);
  const finished = stage === 'verdict';
  const { settled, touch } = useSettled(finished, clock.skipped);
  const { stacked, box } = useStacked(stack);

  const slots = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const;
  const verdictBox = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const [heard, setHeard] = useState('');
  useEffect(() => {
    if (stage === 'shut') setHeard('');
    else if (!finished) setHeard(S.revealing);
    else {
      const [a, b] = slots.map((s) => tidy(spoken(s.current)));
      setHeard(tidy(`${names[0]}: ${a}. ${names[1]}: ${b}. ${tidy(spoken(verdictBox.current))}`));
    }
    // Only a new moment is announced, not every change of the content behind it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, clock.run]);
  useEffect(() => {
    if (settled) done.current?.focus({ preventScroll: true });
  }, [settled, clock.run]);

  return (
    <Card as="section" aria-label={title} className="relative">
      {/* With large text the button moves to a line of its own. Its room is kept from the start, so nothing jumps. */}
      <div className="flex min-h-11 flex-wrap items-center gap-x-2">
        <h2 className="min-w-0 grow basis-32 font-display text-xl leading-tight font-bold text-balance">{title}</h2>
        {!still && <span className={cx('ml-auto', !finished && 'invisible')}><IconButton label={S.replay} icon={RotateCcw} onClick={clock.replay} /></span>}
      </div>

      <OtterPeek members={members} pose={pose(stage, verdictTone, meIsLeft)} still={still} />

      {/* The curtain hangs over the verdict and the button too: their room is kept free, and nothing jumps. */}
      <div className="relative">
        <motion.div
          key={clock.run}
          initial={false}
          animate={{ scale: covered && !still ? 0.96 : 1, opacity: covered && still ? 0 : 1 }}
          transition={{ duration: still ? 0.2 : 0.35, ease: 'easeOut' }}
          inert={covered}
          className={cx('grid min-h-36 gap-2', stacked ? 'grid-cols-1' : 'grid-cols-2', covered && 'invisible')}
          ref={box}
        >
          <Slot member={members[0]} name={names[0]} stacked={stacked} ref={slots[0]}>{left}</Slot>
          <Slot member={members[1]} name={names[1]} stacked={stacked} ref={slots[1]}>{right}</Slot>
        </motion.div>

        <div className="mt-3 flex min-h-13 items-center justify-center" ref={verdictBox}>
          {finished && verdict !== undefined && verdict !== null && (
            <motion.div
              className={cx('rounded-control px-4 py-3 text-center font-display text-lg leading-snug font-bold text-balance', VERDICT_CLASS[verdictTone])}
              initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 420, damping: 18 }}
            >
              {verdict}
            </motion.div>
          )}
        </div>
        {footer !== undefined && footer !== null && <div className={cx('mt-3', !finished && 'invisible')} inert={!finished}>{footer}</div>}
        <div className="mt-3 min-h-14">
          {settled && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
              <Button ref={done} size="lg" block onClick={onDone}>{S.done}</Button>
            </motion.div>
          )}
        </div>

        <KelpCurtain parted={!covered} still={still || (clock.quick && clock.run === 0)} shimmer={stage === 'shut'} />
        {covered && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center text-primary-ink dark:text-ink">
            {stage === 'shut' || stage === 'lead' ? (
              <p className="rounded-pill bg-black/20 px-4 py-2 font-display text-lg font-bold text-balance">
                {stage === 'shut' ? LINES.opening[online ? 0 : 1] : duoLine('reveal.lead', title)}
              </p>
            ) : (
              <motion.span
                key={stage} aria-hidden="true" className="font-display text-8xl leading-none font-black"
                initial={{ scaleX: 1.5, scaleY: 0.5, opacity: 0 }}
                animate={{ scaleX: [1.5, 0.9, 1, 1], scaleY: [0.5, 1.15, 1, 1], y: [0, 0, 0, -26], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.7, times: [0, 0.22, 0.6, 1] }}
              >
                {stage}
              </motion.span>
            )}
          </div>
        )}
        {covered && stage !== 'shut' && (
          <button type="button" className="absolute inset-0 rounded-card focus-visible:outline-3 focus-visible:-outline-offset-4" aria-label={S.skipReveal} onClick={clock.skip} />
        )}
        {clock.skipped && !settled && <div data-taps className="absolute inset-0" aria-hidden="true" onPointerDown={touch} />}
      </div>
      <p className="sr-only" aria-live="polite">{heard}</p>
    </Card>
  );
}
