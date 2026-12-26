// Both otters on one raft, with a pennant for every quiz the two have finished. No total, ever.
import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HostLine, PartnerOtter, partySfx } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import './float.css';

/** Pennants already seen flying in this visit. A new one is hoisted the next time the raft is on screen. */
let flying: Set<string> | null = null;
const TONES = ['text-accent', 'text-primary', 'text-pearl', 'text-shell', 'text-good', 'text-tone'];

export function RaftScene(p: { me: Who; other: Who; alone: boolean; pennants: readonly string[] }) {
  const reduced = useReducedMotion();
  const [fresh] = useState(() => new Set(flying ? p.pennants.filter((id) => !flying!.has(id)) : []));
  useEffect(() => { flying = new Set(p.pennants); }, [p.pennants]);
  useEffect(() => { if (fresh.size) partySfx.twin(); }, [fresh]);

  const n = p.pennants.length;
  const at = (i: number): [number, number] => {
    const t = (i + 1) / (n + 1);
    return [78 + t * 204, 20 + Math.sin(t * Math.PI) * 15];
  };
  return (
    <figure className="m-0">
      <div className="relative h-[8.75rem] overflow-hidden rounded-card border-2 border-line bg-primary-soft">
        <div className={cx('absolute inset-0', !reduced && 'hwf-bob')}>
          <svg viewBox="0 0 360 140" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <circle cx="312" cy="30" r="13" className="fill-current text-shell-soft" />
            <g className="text-ink-2" stroke="currentColor" strokeLinecap="round" fill="none">
              <path d="M78 112V16M282 112V16" strokeWidth="5" />
              <path d="M78 20Q180 50 282 20" strokeWidth="2" />
            </g>
            {p.pennants.map((id, i) => {
              const [x, y] = at(i);
              return (
                <g key={id} transform={`translate(${x} ${y})`}>
                  <path d="M-7.5 0H7.5L0 19Z" className={cx('fill-current stroke-surface', TONES[i % TONES.length], fresh.has(id) && !reduced && 'hwf-hoist')} strokeWidth="1.5" data-pennant={id} />
                </g>
              );
            })}
            <g className="text-shell">
              {[0, 1, 2, 3].map((i) => <rect key={i} x={62 + i * 60} y="106" width="56" height="15" rx="7.5" fill="currentColor" className="stroke-ink-2" strokeWidth="2" />)}
            </g>
          </svg>
          <div className="absolute inset-x-0 bottom-[1.75rem] flex items-end justify-center gap-5">
            <PartnerOtter who={p.me} size={60} silent />
            {p.alone ? null : <PartnerOtter who={p.other} size={60} silent />}
          </div>
        </div>
        <svg viewBox="0 0 440 24" preserveAspectRatio="none" className={cx('absolute -bottom-px left-0 h-6 w-[122%] text-primary/45', !reduced && 'hwf-drift')} aria-hidden="true">
          <path d="M0 8Q20 0 40 8T80 8 120 8 160 8 200 8 240 8 280 8 320 8 360 8 400 8 440 8V24H0Z" fill="currentColor" />
        </svg>
      </div>
      {n ? <figcaption className="pt-2 text-center text-[0.9375rem] font-bold text-ink-2">{n === 1 ? 'One pennant on the raft.' : `${n} pennants on the raft.`}</figcaption> : null}
      {fresh.size ? <HostLine text="Mind the pennants." /> : null}
    </figure>
  );
}
