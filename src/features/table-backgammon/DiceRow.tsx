// The row under the board: every roll so far, and in the middle the Roll button, the tumble, or the dice to spend.
import { motion, useAnimate } from 'motion/react';
import { useEffect, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { DiceTray, Die, RollButton } from '@/kits/table-dice-kit';
import { useComfort } from '@/kits/table-core-kit';
import { DIE, TEXT } from './content';
import { diceView, type DieView } from './turn';
import type { Step } from './moves';

export const DIE_PX = 44;
const POP_S = 0.16;

/** The dice of a turn at rest. With `onDie` they are mine to spend. */
export function RestingDice({ dice, steps, lead, dim, sunk, onDie }: {
  dice: readonly [number, number];
  steps: readonly Step[];
  lead: number | null;
  dim: boolean;
  /** Nothing fits: they settle a little lower. */
  sunk: boolean;
  onDie?(die: DieView): void;
}): ReactElement {
  const still = useReducedMotion();
  const [comfort] = useComfort();
  const pops = !still && comfort.speed !== 'off';
  return (
    <div
      role="group" aria-label={TEXT.dice} data-bg-dice={dice.join()}
      className={cx('flex justify-center gap-[10px] pb-2 transition-[translate,opacity] duration-200', sunk && 'translate-y-1', dim && 'opacity-50')}
    >
      {diceView(dice, steps, lead).map((die, i) => {
        const { value, used } = die;
        const art = <Die value={value} size={DIE_PX} locked={used} glow={onDie !== undefined && die.lead} />;
        const label = used ? DIE.used(value) : die.lead ? DIE.first(value) : DIE.unused(value);
        return (
          // the third and fourth face of a double pop out of the first two
          <motion.span key={i} className="block" initial={pops && i > 1 ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ duration: POP_S, ease: 'easeOut' }}>
            {onDie ? (
              <button type="button" aria-label={label} onClick={() => onDie(die)} data-bg-die={used ? 'used' : die.lead ? 'lead' : 'free'} className="block rounded-[10px]">
                <span aria-hidden="true" className="block">{art}</span>
              </button>
            ) : art}
          </motion.span>
        );
      })}
    </div>
  );
}

/** Dice in the air, or waiting for the roll to be on record. */
export function FlyingDice({ dice, id, rolling, onSettled }: { dice: readonly number[]; id: string; rolling: boolean; onSettled(): void }): ReactElement {
  return <div className="w-[98px]"><DiceTray dice={[...dice]} rolling={rolling} rollId={id} shaking={!rolling} size={DIE_PX} onSettled={onSettled} label={TEXT.dice} /></div>;
}

/** `poke` counts the taps on the board before rolling: the button answers each with one beat. */
export function RollHere({ poke, onRoll }: { poke: number; onRoll(): void }): ReactElement {
  const [box, animate] = useAnimate<HTMLDivElement>();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (poke > 0 && !reduced) void animate(box.current, { scale: [1, 1.07, 1] }, { duration: 0.42, ease: 'easeInOut' });
  }, [poke, reduced, animate, box]);
  return <div ref={box} className="w-[168px]"><RollButton onRoll={onRoll} /></div>;
}

export function RowLayout({ left, children, note }: { left: ReactNode; children: ReactNode; note?: ReactNode }): ReactElement {
  if (note) {
    return (
      <div className="flex min-h-[72px] items-center justify-center gap-3">
        <div className="shrink-0 pt-2">{children}</div>
        <p className="max-w-[260px] text-[13px] font-semibold leading-[1.3] text-ink-2" data-bg-opening>{note}</p>
      </div>
    );
  }
  return (
    <div className="grid min-h-[72px] grid-cols-[minmax(max-content,1fr)_auto_minmax(0,1fr)] items-center gap-2">
      <div>{left}</div>
      {children}
    </div>
  );
}
