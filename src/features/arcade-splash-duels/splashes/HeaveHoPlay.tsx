// Heave Ho: swells roll down a lane to the grip line. One transform per frame moves the whole lane; the crest crossing
// the line is the beat, the tone only keeps it company.
import { useRef } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { cx } from '@/core/ui';
import { useShellOtter } from '@/kits/arcade-kit';
import { SLIP_LINES } from '../content/copy';
import { BEATS, COUNT_IN, MAX_PULL, TAP, nearestBeat, pullOf } from '../logic/splashes/heaveHo';
import type { BeatMark, HeaveHoPrompt, HeaveHoState } from '../logic/splashes/heaveHo';
import { GAME_ID } from '../logic/types';
import type { SplashPlayProps } from '../logic/types';
import { Crest, Pool } from '../ui/art';
import { useSlipBubble } from '../ui/SlipBubble';
import { useChange, useFrame, useOneFinger } from '../ui/hooks';

const SPACING = 92;
const GRIP = 0.72;
const REACH = 12;
export const BEAT_TONE = `${GAME_ID}.beatTone`;

const MARK: Readonly<Record<BeatMark, string>> = { perfect: 'text-shell', good: 'text-good', slip: 'text-line-strong opacity-50' };

export function HeaveHoPlay({ prompt, state, clock, record, partner, tint, calm }: SplashPlayProps<HeaveHoPrompt, HeaveHoState>) {
  const lane = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLDivElement>(null);
  const heard = useRef(-1);
  const [tone] = useMySetting(BEAT_TONE, true);
  const slip = useSlipBubble(calm);
  const otter = useShellOtter();

  useFrame(() => {
    const t = clock.now();
    if (lane.current) lane.current.style.transform = `translateY(${(t / prompt.beatMs) * SPACING}px)`;
    const n = Math.floor(t / prompt.beatMs);
    if (n <= heard.current || n >= COUNT_IN + BEATS) return;
    heard.current = n;
    if (!tone) return;
    const lull = prompt.lulls.includes(n - COUNT_IN);
    sfx.tone(n < COUNT_IN ? 523 : lull ? 165 : 330, lull ? 0.08 : 0.12, { type: 'triangle', volume: lull ? 0.18 : 0.4 });
  });

  const flash = (): void => {
    if (!calm) grip.current?.animate([{ transform: 'scaleY(2.200)' }, { transform: 'scaleY(1)' }], { duration: 180, easing: 'ease-out' });
  };
  useChange(state.perfects, (n) => {
    haptics.heavy();
    flash();
    if (n % 4 === 0) otter.cheer();
  });
  useChange(state.goods, () => {
    haptics.light();
    flash();
  });
  useChange(state.slips, (n) => slip.say(prompt.lulls.includes(nearestBeat(prompt, clock.now())) ? SLIP_LINES.lull : SLIP_LINES.beat, n));

  const pull = pullOf(state);
  const lead = partner?.x === undefined ? (pull / MAX_PULL) * REACH : Math.max(-REACH, Math.min(REACH, pull - partner.x));
  const finger = useOneFinger((event) => record(TAP, undefined, undefined, event.timeStamp));
  return (
    <div className="flex h-full touch-none flex-col gap-3 p-3" data-testid="sd-tap" {...finger}>
      <Pool className="min-h-0 flex-1">
        <div className="absolute inset-x-0" style={{ top: `${GRIP * 100}%` }}>
          <div ref={lane} className="absolute inset-x-0 top-0 will-change-transform">
            {Array.from({ length: COUNT_IN }, (_, i) => (
              <span key={`c${i}`} className="absolute left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill border-2 border-cove bg-surface font-display text-2xl text-cove nums" style={{ top: -i * SPACING }}>{COUNT_IN - i}</span>
            ))}
            {Array.from({ length: BEATS }, (_, k) => {
              const mark = state.marks[k];
              return (
                <div key={k} className="absolute inset-x-3" style={{ top: -(COUNT_IN + k) * SPACING }} data-beat={k} data-lull={prompt.lulls.includes(k) || undefined}>
                  {prompt.lulls.includes(k)
                    ? <div className={cx('mx-6 border-t-4 border-dashed', mark ? 'border-warn' : 'border-line-strong')} />
                    : (
                      // The foam bar and its rings lie exactly on the beat: on the grip, the two become one.
                      <div className={cx('transition-colors duration-100', mark ? MARK[mark] : 'text-cove')}>
                        <Crest className="absolute left-5 top-0 h-10 w-[calc(100%-2.5rem)] opacity-40" />
                        <span className="absolute inset-x-1 -top-1 h-2 rounded-pill bg-current" />
                        <span className="absolute -top-2.5 left-0 size-5 rounded-pill bg-current" /><span className="absolute -top-2.5 right-0 size-5 rounded-pill bg-current" />
                      </div>
                    )}
                </div>
              );
            })}
          </div>
          <div ref={grip} className="absolute inset-x-0 -top-0.5 h-1.5 bg-play" data-testid="sd-grip" />
          <span className="absolute -top-3 left-1 size-6 rounded-pill border-4 border-play bg-surface" /><span className="absolute -top-3 right-1 size-6 rounded-pill border-4 border-play bg-surface" />
        </div>
        {slip.layer}
      </Pool>
      <div className="relative h-20 flex-none overflow-hidden rounded-card border-2 border-line bg-surface" role="img" aria-label={`Rope pull ${pull}`}>
        <div className="absolute inset-x-4 top-1/2 h-2.5 -translate-y-1/2 rounded-pill bg-shell" style={{ backgroundImage: 'repeating-linear-gradient(115deg, transparent 0 7px, var(--oh-lip) 7px 10px)' }} />
        <div className="absolute left-1/2 top-2 h-16 border-l-2 border-dashed border-line-strong" />
        <span className="absolute left-3 top-1/2 size-9 -translate-y-1/2 rounded-pill border-4 border-surface" style={{ background: tint.accent }} />
        <span className="absolute right-3 top-1/2 size-9 -translate-y-1/2 rounded-pill border-4 border-surface bg-line-strong" />
        <motion.div
          className="absolute top-1/2 -ml-5 -mt-5 size-10" initial={false} animate={{ left: `${50 - (lead / REACH) * 32}%` }}
          transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18 }}
        >
          <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 20C4 4 0 14 4 20s2 14 16 0Zm0 0C36 4 40 14 36 20s-2 14-16 0Z" fill="#5f8d2b" stroke="#2f4c12" strokeWidth="2.500" /><circle cx="20" cy="20" r="6" fill="#86b34a" stroke="#2f4c12" strokeWidth="2.500" /></svg>
        </motion.div>
        <span className="absolute bottom-0.5 left-3 text-xs font-extrabold nums">{pull}</span>
      </div>
    </div>
  );
}
