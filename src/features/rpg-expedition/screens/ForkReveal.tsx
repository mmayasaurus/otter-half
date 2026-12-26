// The two picks open: shells first, then one rope or a friendly tug. Watched once per fork and phone.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { HeroPortrait } from '@/kits/rpg-art';
import type { MemberId } from '@/kits/rpg-engine';
import { SealedPairPanel, fmt, rpgHaptics, rpgSfx, useRpgUiPrefs } from '@/kits/rpg-ui';
import { nodeOf } from '../logic/map';
import { nameOf } from '../logic/names';
import { pickLine } from '../road';
import type { Road } from '../road';
import { SETS, say } from '../strings';
import { Glyph, PawIcon } from './bits';

const TELL_MS = 1500;

function PickOf({ road, who, nodeId }: { road: Road; who: MemberId | null; nodeId: string | undefined }): JSX.Element | null {
  const node = nodeOf(road.exp.map, nodeId);
  if (!node) return null;
  const look = who ? road.lookOf(who) : undefined;
  return (
    <span className="flex items-center gap-2">
      {look && <HeroPortrait look={look} size={36} />}
      <Glyph node={node} state="next" size={40} />
      <span className="min-w-0 text-sm leading-tight font-bold wrap-anywhere">{nameOf(road.index, road.ch, node)}</span>
    </span>
  );
}

export function ForkReveal({ road, announce }: { road: Road; announce(line: string): void }): JSX.Element | null {
  const { outcome, picks, me, partner, theirName, trip, exp, outcomeLine, markRevealed } = road;
  const [told, setTold] = useState(false);
  const { quickReveals } = useRpgUiPrefs();
  const calm = useReducedMotion() || quickReveals;
  const agreed = outcome?.k === 'agreed';
  const finish = useRef(markRevealed);
  useEffect(() => { finish.current = markRevealed; }, [markRevealed]);
  const line = agreed && outcome ? say(trip.claims[`full.${outcome.row}`] ? 'reveal.full' : 'reveal.tether') : outcomeLine ?? '';

  const tell = useCallback(() => {
    setTold(true);
    announce(agreed ? say('reveal.say.same') : `${say('reveal.say.split')} ${outcomeLine ?? ''}`);
    if (agreed) { rpgSfx.splice(); rpgHaptics.flourish(); } else rpgSfx.knot();
  }, [agreed, announce, outcomeLine]);
  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => finish.current(), TELL_MS);
    return () => clearTimeout(timer);
  }, [told]);

  if (!outcome) return null;
  const left = outcome.k === 'split' && outcome.winner === me;
  return (
    <div data-testid="fork-reveal" data-outcome={outcome.k} onClick={told ? () => finish.current() : undefined}>
      <SealedPairPanel
        state="both" what="vote" revealStyle="shell" layout="split" partnerName={theirName} revealKey={exp.openRunId ?? 'fork'} onRevealed={tell}
        mine={<PickOf road={road} who={me} nodeId={picks.mine} />} theirs={<PickOf road={road} who={partner} nodeId={picks.theirs} />}
        footer={(
          <div className="flex flex-col items-center gap-1 pb-1 text-center">
            <svg viewBox="0 0 220 34" className="h-9 w-full max-w-72" aria-hidden="true">
              {agreed
                ? <path d="M8 22C50 6 80 30 110 17S170 6 212 20" pathLength={100} className={told && !calm ? 'exp-join' : undefined} fill="none" stroke="var(--oh-together)" strokeWidth={5} strokeLinecap="round" />
                : (
                  <g className={told && !calm ? 'exp-tug' : undefined} style={{ '--exp-to': left ? '-34px' : '34px', transform: `translateX(${left ? -34 : 34}px)` } as React.CSSProperties}>
                    <path d="M-60 18h340" stroke="var(--oh-ink-2)" strokeWidth={4} strokeLinecap="round" />
                    <path d="M98 18c6-14 18 14 24 0" fill="none" stroke="var(--oh-adventure)" strokeWidth={7} strokeLinecap="round" />
                  </g>
                )}
            </svg>
            {agreed && told && !calm && <span className="exp-pip -mt-8 text-together"><PawIcon size={20} /></span>}
            <p className="font-display text-lg leading-tight font-semibold">{agreed ? pickLine(SETS.sync, `${exp.id}.${outcome.row}`) : fmt(pickLine(SETS.split, `${exp.id}.${outcome.row}`), { winner: road.nameOf(outcome.winner), other: road.nameOf(outcome.other) })}</p>
            <p className="leading-snug font-semibold text-ink-2" data-testid="reveal-line">{line}</p>
          </div>
        )}
      />
    </div>
  );
}
