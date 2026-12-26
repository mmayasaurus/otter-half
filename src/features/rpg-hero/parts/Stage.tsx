import { useEffect, useRef, useState, type JSX } from 'react';
import { motion, useAnimate } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { describeLook, Fx, HeroFigure, HeroSilhouette, type Expression, type Pose } from '@/kits/rpg-art';
import type { HeroBuild, HeroLook } from '@/kits/rpg-engine';
import { say, STEP_TITLE, WIZARD } from '../content/copy';
import type { Peek } from '../peek';
import { Backdrop } from './Backdrop';

function Caption({ name, note }: { name: string; note?: string }): JSX.Element {
  return (
    <span className="absolute inset-x-1 bottom-1.5 mx-auto flex w-fit max-w-full flex-col items-center rounded-control bg-surface/90 px-2.5 py-0.5 text-center text-xs leading-tight font-bold shadow-card">
      <span className="max-w-full truncate">{name}</span>
      {note && <span className="max-w-full font-semibold text-ink-2">{note}</span>}
    </span>
  );
}

export interface StageProps {
  look: HeroLook; name: string; pose: Pose; expression?: Expression;
  /** A new number makes the figure hop: 0 stays where it is. */
  hop: number;
  partnerName: string | null; theirs: HeroBuild | undefined; peek: Peek | undefined;
}

/** Both ends of the line while a Tender is being made: mine on the left, whatever is known of the other on the right. */
export function Stage({ look, name, pose, expression, hop, partnerName, theirs, peek }: StageProps): JSX.Element {
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (!hop || reduced) return;
    void animate(scope.current, { scaleY: [0.74, 1.12, 0.94, 1], scaleX: [1.2, 0.93, 1.05, 1], y: [0, -20, 0, 0] }, { duration: 0.42, ease: 'easeOut' });
  }, [animate, hop, reduced, scope]);

  // they signed while I was still choosing: a cheer, once
  const had = useRef(theirs !== undefined);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (had.current || !theirs) return undefined;
    had.current = true;
    setCheer(true);
    const t = setTimeout(() => setCheer(false), 3200);
    return () => clearTimeout(t);
  }, [theirs]);

  const seen = theirs?.look ?? peek?.look;
  const theirName = theirs?.name ?? peek?.name ?? partnerName ?? '';
  return (
    <Backdrop className="h-42">
      <div className="mx-auto grid h-full max-w-sm grid-cols-2">
        <div className="relative flex items-end justify-center pb-3">
          <div ref={scope} className="origin-bottom" data-testid="my-figure">
            <HeroFigure look={look} pose={pose} size={128} title={describeLook(look, { ...(name ? { name } : {}), pose })} {...(expression ? { expression } : {})} />
          </div>
          <Caption name={name || say(WIZARD.makingBare)} />
        </div>
        <div className="relative flex items-end justify-center pb-3" data-testid="their-place" data-seen={theirs ? 'saved' : seen ? 'peek' : 'nobody'}>
          {seen ? (
            <motion.div
              key="seen" className="origin-bottom" initial={reduced ? { opacity: 0 } : { scale: 0.8, rotate: -5, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 11 }}
            >
              <HeroFigure
                look={seen} facing="left" size={128} pose={cheer ? 'cheer' : theirs ? 'ready' : 'wave'}
                title={describeLook(seen, { name: theirName, pose: cheer ? 'cheer' : theirs ? 'ready' : 'wave' })}
              />
            </motion.div>
          ) : <HeroSilhouette size={128} />}
          {cheer && <Fx kind="confetti" at={[50, 40]} size={150} />}
          <Caption
            name={seen ? theirName : partnerName ? (peek ? partnerName : say(WIZARD.otherSpot, { partner: partnerName })) : say(WIZARD.fraySpot)}
            {...(theirs ? {} : peek ? { note: seen ? say(STEP_TITLE[peek.step]) : say(WIZARD.making, { partner: partnerName ?? 'Fray' }) } : {})}
          />
        </div>
      </div>
    </Backdrop>
  );
}
