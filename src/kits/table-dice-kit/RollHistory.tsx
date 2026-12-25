// Every roll of a match in a plain list, and the chip that opens it with the dice style choice underneath.
import { useMemo, useState, type ReactElement } from 'react';
import { Chip, Divider, Sheet, cx } from '@/core/ui';
import { DICE_COPY, HISTORY_COPY } from './copy';
import { DiceSkinPicker } from './DiceSkinPicker';
import { DieArt, LockGlyph } from './DieArt';
import { PipFace } from './PipFace';
import { describeRoll } from './records';
import { useDiceNumerals, useMyDiceSkin } from './settings';
import type { RollRecord } from './types';

export interface RollHistoryProps {
  rolls: RollRecord[];
  names: [string, string];
  /** Default 'newest'. */
  order?: 'newest' | 'oldest';
  /** Most rows shown; the newest are kept. Default 60. */
  max?: number;
  /** Commit numbers to tag as "luckiest". */
  highlight?: number[];
}

export function RollHistory({ rolls, names, order = 'newest', max = 60, highlight }: RollHistoryProps): ReactElement {
  const skin = useMyDiceSkin();
  const [numerals] = useDiceNumerals();
  const rows = useMemo(() => {
    const numbered = rolls.map((roll, i) => ({ roll, ordinal: i + 1 })).slice(-Math.max(1, max));
    return order === 'newest' ? numbered.reverse() : numbered;
  }, [rolls, order, max]);

  if (rolls.length === 0) return <p className="py-3 text-center text-ink-3">{DICE_COPY.noRolls}</p>;

  const earlier = rolls.length - rows.length;
  const more = earlier > 0 && (
    <li key="earlier" className="py-3 text-center text-sm text-ink-3">
      {HISTORY_COPY.earlier(earlier)}
    </li>
  );
  return (
    <ol className="divide-y divide-line">
      {order === 'oldest' && more}
      {rows.map(({ roll, ordinal }) => {
        const name = names[roll.seat] ?? '';
        return (
          <li key={`${roll.commitNo}-${ordinal}`} className="relative flex min-h-11 items-center gap-2 py-2">
            <span className="sr-only">
              {`Roll ${ordinal}. ${describeRoll(name, roll.dice, roll.kept)}${highlight?.includes(roll.commitNo) ? ' Luckiest roll.' : ''}`}
            </span>
            <span className="contents" aria-hidden="true">
              <span className="w-24 shrink-0">
                <Chip size="sm" tone={roll.seat === 0 ? 'primary' : 'accent'} icon={<SeatMark seat={roll.seat} />}>
                  {name}
                </Chip>
              </span>
              <span className="nums w-8 shrink-0 text-sm text-ink-3">#{ordinal}</span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                <span className="flex flex-wrap gap-1">
                  {roll.dice.map((value, i) => {
                    const kept = roll.kept?.[i] === true;
                    return (
                      <span key={i} className="relative block size-[22px]">
                        <span className={cx('block size-full', kept && 'opacity-60')}>
                          <DieArt value={value} skin={skin} numerals={numerals} mini />
                        </span>
                        {kept && <LockGlyph className="absolute -right-1 -top-1 size-[10px] text-ink" />}
                      </span>
                    );
                  })}
                </span>
                {highlight?.includes(roll.commitNo) && (
                  <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-xs font-bold text-shell">{HISTORY_COPY.luckiest}</span>
                )}
              </span>
            </span>
          </li>
        );
      })}
      {order === 'newest' && more}
    </ol>
  );
}

/** One pip or two: which seat rolled, told by shape as well as colour. */
function SeatMark({ seat }: { seat: 0 | 1 }): ReactElement {
  return <PipFace value={seat + 1} size={16} decorative />;
}

export interface RollsButtonProps {
  rolls: RollRecord[];
  names: [string, string];
}

/** A chip ("Rolls · 14") that opens a sheet with the roll list and the dice style. Hidden before the first roll. */
export function RollsButton({ rolls, names }: RollsButtonProps): ReactElement | null {
  const [open, setOpen] = useState(false);
  if (rolls.length === 0) return null;
  return (
    <>
      <Chip onClick={() => setOpen(true)} icon={<PipFace value={3} size={16} decorative />}>
        {HISTORY_COPY.chip(rolls.length)}
      </Chip>
      <Sheet open={open} onClose={() => setOpen(false)} title={DICE_COPY.historyTitle}>
        <RollHistory rolls={rolls} names={names} />
        <Divider className="mb-4" />
        <DiceSkinPicker />
      </Sheet>
    </>
  );
}
