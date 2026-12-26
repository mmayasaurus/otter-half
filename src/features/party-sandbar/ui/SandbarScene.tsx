// The strip of sand at the top of Home (spec 3.1, section 8): one still SVG, a few elements that move by transform.
import { useEffect, useRef, useState } from 'react';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { PartnerPlace } from '../model/misc';
import type { TonightSetting } from '../model/types';
import { SCENE } from '../strings';
import { Barnacle } from './Barnacle';
import { useMotion, whoOf } from './common';

const BUBBLES = [
  { left: '48%', top: '9%', size: 1.5, delay: 0 }, { left: '53%', top: '33%', size: 1.05, delay: -1.3 },
  { left: '61%', top: '15%', size: 1.3, delay: -2.2 }, { left: '43%', top: '44%', size: 0.85, delay: -0.7 },
  { left: '68%', top: '36%', size: 0.95, delay: -1.8 },
] as const;

export function SandbarScene({ me, partner, place, waiting, setting }: {
  me: Member; partner: Member | null; place: PartnerPlace; waiting: number; setting: TonightSetting;
}) {
  const motion = useMotion();
  const [hop, setHop] = useState(0);
  const before = useRef(place);
  useEffect(() => {
    if (place === 'sandbar' && before.current !== 'sandbar') setHop((n) => n + 1);
    before.current = place;
  }, [place]);

  return (
    <div role="img" aria-label={partner ? SCENE.alt : SCENE.altSolo} data-scene="" data-place={place}
      className="relative h-[8.25rem] w-full overflow-hidden rounded-card border border-line shadow-card">
      <svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
        <rect width="360" height="132" className="fill-cove-soft" />
        {/* The light changes a step: warm when you are in one room, moonlit when you are not. */}
        <rect width="360" height="132" className={cx('transition-opacity duration-700', setting === 'together' ? 'fill-play-soft opacity-70' : 'fill-pearl-soft opacity-40')} />
        <circle cx="206" cy="30" r="13" className={cx('transition-colors duration-700', setting === 'together' ? 'fill-shell-soft' : 'fill-surface')} />
        <path d="M0 66 C60 60 110 70 180 64 C250 58 300 68 360 62 V132 H0 Z" className="fill-cove opacity-20" />
        <g className={motion('sb-lap')}>
          <path d="M-12 76 q15 -5 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" strokeWidth="1.6" className="stroke-surface opacity-70" strokeLinecap="round" />
        </g>
        <path d="M-6 132 V104 C40 84 96 92 150 88 C214 83 292 78 366 92 V132 Z" className="fill-shell-soft" />
        <path d="M-6 104 C40 84 96 92 150 88 C214 83 292 78 366 92" fill="none" strokeWidth="2.4" className="stroke-surface" />
        <g className="fill-line-strong opacity-40">
          <circle cx="30" cy="112" r="1.4" /><circle cx="122" cy="119" r="1.2" /><circle cx="178" cy="108" r="1.5" /><circle cx="236" cy="121" r="1.3" /><circle cx="262" cy="104" r="1.1" />
        </g>
        <path d="M151 120 l3 -8 l3 8 M147 116 q7 5 14 0" fill="none" strokeWidth="1.6" strokeLinecap="round" className="stroke-accent opacity-60" />
      </svg>

      {/* the signpost */}
      <div aria-hidden="true" className="absolute bottom-[1.1rem] left-[1.9rem] top-10 w-[0.42rem] rounded-b-sm bg-line-strong" />
      <div aria-hidden="true" className="absolute left-2.5 top-2.5 -rotate-2 rounded-[0.6rem_0.9rem_0.7rem_1rem] border-2 border-line-strong bg-surface px-3 py-1 font-display text-lg font-semibold leading-tight text-ink shadow-card">
        {SCENE.sign}
      </div>

      {BUBBLES.slice(0, Math.min(5, waiting)).map((b, i) => (
        <span key={i} aria-hidden="true" data-scene-bubble="" className={cx('absolute rounded-full border-2 border-primary bg-surface/60', motion('sb-float'))}
          style={{ left: b.left, top: b.top, width: `${b.size}rem`, height: `${b.size}rem`, animationDelay: `${b.delay}s`, animationDuration: `${3 + (i % 3) * 0.5}s` }}>
          <span className="absolute left-[18%] top-[16%] size-[26%] rounded-full bg-surface" />
        </span>
      ))}

      <span aria-hidden="true" className="absolute bottom-2 left-[21%] flex"><PartnerOtter who={whoOf(me)} size={56} mood={waiting > 0 ? 'curious' : 'idle'} silent /></span>
      {partner ? (
        <span key={hop} aria-hidden="true" className={cx('absolute bottom-3 left-[46%] flex', hop > 0 && motion('sb-hop'))}>
          <PartnerOtter who={whoOf(partner)} size={56} silent mood={place === 'sandbar' ? 'delighted' : place === 'offline' ? 'sleepy' : 'idle'} />
          {place === 'offline' && <span className={cx('absolute -right-3 -top-3 font-display text-base font-semibold text-ink-2', motion('sb-zzz'))}>z</span>}
        </span>
      ) : (
        <span aria-hidden="true" className="absolute bottom-4 left-[47%] h-5 w-14 rounded-[50%] border-2 border-dashed border-line-strong" />
      )}
      <Barnacle pose="lean" tip className="absolute bottom-0 right-1.5 h-[6.4rem] w-[5.15rem]" />
    </div>
  );
}
