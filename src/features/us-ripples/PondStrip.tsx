// The strip at the top of the Pond: both otters, their skies, and everything that travels between them.
import type { ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { SkyGlyph, type Sky } from '@/kits/us-common-kit';
import { WEATHER_BY_ID } from './catalog';
import { Performer, Water, type Playing } from './Stage';

function Pin({ sky, color, label, onClick }: { sky: Sky | null; color: string; label: string; onClick: () => void }): ReactElement {
  const reduced = useReducedMotion();
  const twinkles = !reduced && (sky?.kind === 'starry' || sky?.kind === 'glowing');
  return (
    <button type="button" aria-label={label} onClick={onClick} className="group grid min-h-11 min-w-11 place-items-center">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={sky ? `${sky.kind}${sky.setAt}` : 'none'}
          className="inline-flex h-9 items-center gap-1 rounded-pill border-2 bg-surface pl-1 pr-2.5 text-sm font-bold text-ink shadow-card group-active:scale-95 motion-reduce:transition-none"
          style={{ borderColor: color }}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.8 }}
          animate={sky?.kind === 'stormy' && !reduced ? { opacity: [0, 1, 0.45, 1], y: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          {sky ? (
            <>
              <motion.span aria-hidden="true" animate={twinkles ? { opacity: [1, 0.55, 1] } : { opacity: 1 }} transition={twinkles ? { duration: 3.2, repeat: Infinity } : undefined}>
                <SkyGlyph kind={sky.kind} size={26} />
              </motion.span>
              {WEATHER_BY_ID[sky.kind].name}
            </>
          ) : <><Plus className="ml-1 size-4" strokeWidth={2.8} aria-hidden="true" />My sky</>}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export function PondStrip({ me, partner, partnerHere, mySky, partnerSky, playing, onMySky, onPartnerSky, onPoke }: {
  me: Member;
  partner: Member | null;
  partnerHere: boolean;
  mySky: Sky | null;
  partnerSky: Sky | null;
  playing: Playing | null;
  onMySky: () => void;
  onPartnerSky: () => void;
  onPoke: () => void;
}): ReactElement {
  const reduced = useReducedMotion();
  const helps = mySky ? `Your sky: ${WEATHER_BY_ID[mySky.kind].name}. Change it` : 'Set your sky';
  return (
    <Water className="h-[9.25rem] w-full">
      <div className="grid h-full grid-cols-2">
        <div className="flex flex-col items-center justify-between pb-2 pt-0.5">
          <Pin sky={mySky} color={me.color} label={helps} onClick={onMySky} />
          <button type="button" aria-label={`${me.name}, your otter. ${helps}`} onClick={onMySky}>
            <Performer member={me} side="left" playing={playing} mood={mySky?.kind === 'stormy' || mySky?.kind === 'drizzly' ? 'calm' : 'happy'} />
          </button>
        </div>
        <div className="flex flex-col items-center justify-between pb-2 pt-0.5">
          {partner ? (
            <>
              {partnerSky ? <Pin sky={partnerSky} color={partner.color} label={`${partner.name}'s sky: ${WEATHER_BY_ID[partnerSky.kind].name}. Show more`} onClick={onPartnerSky} /> : <span className="h-11" />}
              <button type="button" aria-label={`${partner.name}'s otter${partnerHere ? ', here now' : ''}. Splash`} onClick={onPoke} className="relative">
                {partnerHere ? <span aria-hidden="true" className="absolute -inset-2 rounded-pill" style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${partner.color} 55%, transparent), transparent)` }} /> : null}
                <motion.span className="relative block" animate={partnerHere && !reduced ? { y: [0, -3, 0] } : { y: 0 }} transition={partnerHere && !reduced ? { duration: 3, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}>
                  <Performer member={partner} side="right" playing={playing} mood="calm" />
                </motion.span>
              </button>
            </>
          ) : null}
        </div>
      </div>
      {playing?.scene.ring && partner && !reduced ? (
        <motion.span
          key={playing.key}
          aria-hidden="true"
          className="pointer-events-none absolute top-[66%] size-11 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[3px] border-accent"
          initial={{ left: '26%', opacity: 0, scale: 0.4 }}
          animate={{ left: ['26%', '50%', '74%'], opacity: [0, 0.9, 0], scale: [0.4, 1, 1.5] }}
          transition={{ duration: 1.15, ease: 'easeInOut' }}
        />
      ) : null}
    </Water>
  );
}
