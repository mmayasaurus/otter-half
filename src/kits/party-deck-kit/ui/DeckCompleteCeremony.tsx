import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Dialog, OtterAvatar, Sheet, cx } from '@/core/ui';
import { bottleSlot } from '../bottleSlots';
import { tideName } from '../constants';
import { useRuntime } from '../runtime';
import type { Deck } from '../types';
import { useCustomCards } from '../useCustomCards';
import { useDeckAndEngine } from '../useDeck';
import { BottleEditor } from './BottleEditor';
import { isLargeText } from './largeText';
import { Water } from './Water';

/** Where the water stands once the tide is in, as a share of the screen. */
const HIGH_WATER = 0.68;

/** The moment a deck is finished. Show it while `justCompletedCycle` is true; each partner sees it once a tide. */
export function DeckCompleteCeremony({ deck, onClose }: { deck: Deck<unknown>; onClose: () => void }) {
  const rt = useRuntime();
  const { handle, engine } = useDeckAndEngine(rt, deck);
  const { mine, shared } = useCustomCards(deck.def.id);
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'rising' | 'in' | 'writing' | 'leaving'>('rising');
  const [large] = useState(isLargeText); // then the words get the whole screen, on plain water
  const high = large ? 1 : HIGH_WATER;
  const main = useRef<HTMLButtonElement>(null);
  const slot = bottleSlot(deck.def.id);
  const washedUp = [...mine, ...shared].filter((c) => c.dealtAt !== undefined).length;
  const otters = [rt.me, rt.partner].filter((m) => m !== null);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase((p) => (p === 'rising' ? 'in' : p)), 60),
      setTimeout(() => { celebrate('shells'); sfx.play('levelup'); haptics.success(); }, reduced ? 100 : 850),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduced]);

  const close = () => {
    if (phase === 'leaving') return;
    void engine?.closeCeremony();
    setPhase('leaving');
    setTimeout(onClose, reduced ? 150 : 620);
  };
  const up = phase !== 'rising' && phase !== 'leaving';

  return (
    <>
      <Dialog open={phase !== 'writing'} onClose={close} initialFocus={main} tone="cove" title="You finished the deck."
        body={`Every card in ${deck.def.title} has had its turn. The ${tideName(handle.cycle)} is in: reshuffled, with a few more bottles in the mix.`}
        className={cx('fixed inset-0 isolate max-h-none max-w-none rounded-none border-0 bg-bg pb-safe-4 text-center', large ? 'pt-safe' : 'pt-[min(40dvh,24rem)]')}
        actions={
          <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
            <Button ref={main} block size="lg" onClick={close}>Bring in the tide</Button>
            {slot && <Button block variant="ghost" onClick={() => setPhase('writing')}>Write a bottle for it</Button>}
          </div>
        }>
        <dl className={cx('mx-auto mt-2 grid max-w-sm gap-2', large ? 'grid-cols-1' : 'grid-cols-3')}>
          {([['Hearted by both', handle.hearts.ours.size], ['Bottles washed up', washedUp], ['Tides completed', handle.cycle - 1]] as const).map(([label, n]) => (
            <div key={label} className="flex flex-col-reverse justify-end rounded-card bg-surface p-3">
              <dt className="text-sm leading-tight text-ink-2">{label}</dt>
              <dd className="nums font-display text-3xl text-ink">{n}</dd>
            </div>
          ))}
        </dl>
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <Water level={reduced || up ? high : 0} tone="text-cove-soft" crestHeight={22} />
          {!large && <motion.div className="absolute inset-x-0 flex justify-center" style={{ bottom: `calc(${HIGH_WATER * 100}% - 2.2rem)` }}
            initial={reduced ? { opacity: 0 } : { y: 240, opacity: 0 }} animate={up ? { y: 0, opacity: 1 } : reduced ? { opacity: 0 } : { y: 240, opacity: 0 }}
            transition={{ duration: reduced ? 0.15 : 0.7, ease: 'easeOut' }}>
            <div className="dk-bob relative flex">
              {otters.map((m, i) => (
                <div key={m.id} className={i === 0 ? '-rotate-6' : '-ml-3 rotate-6'}><OtterAvatar look={m.otter} size={132} mood="love" /></div>
              ))}
              {otters.length === 2 && <Paws left={otters[0].otter.fur} right={otters[1].otter.fur} />}
            </div>
          </motion.div>}
          {/* A strip of the same water in front, so the two are in it rather than on it. */}
          <div className="absolute inset-x-0 bottom-0" style={{ height: `calc(${HIGH_WATER * 100}% - 1.1rem)` }}>
            {up && !large && <Water level={1} tone="text-cove-soft" crestHeight={14} className="overflow-visible" />}
          </div>
        </div>
      </Dialog>
      {slot && (
        <Sheet open={phase === 'writing'} onClose={() => setPhase('in')} label="Write a bottle">
          <BottleEditor slot={slot} onSaved={() => setPhase('in')} />
        </Sheet>
      )}
    </>
  );
}

/** Two paws holding on to each other between the otters. */
function Paws({ left, right }: { left: string; right: string }) {
  return (
    <svg viewBox="0 0 88 36" width="88" height="36" className="absolute bottom-3.5 left-1/2 -translate-x-1/2">
      <path d="M8 27C20 28 30 24 42 16" stroke={left} strokeWidth="17" strokeLinecap="round" fill="none" />
      <path d="M80 27C68 28 58 24 46 16" stroke={right} strokeWidth="17" strokeLinecap="round" fill="none" />
      <path d="M39 9.5v5M44 8.5v6M49 9.5v5" stroke="rgb(0 0 0 / .3)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
