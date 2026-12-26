import type { JSX } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { pickBanter } from '@/kits/rpg-content';
import type { ContentIndex, HeroLook, Id } from '@/kits/rpg-engine';
import { say, WIZARD } from '../../content/copy';
import { temperaments, temperOf } from '../../core';
import { toggleTemperament } from '../../draft';
import { useIndex } from '../../saveReads';
import type { StepProps } from './types';

/** One line this Tender might say after an untangling. */
export function sampleLine(c: ContentIndex, mine: readonly Id[], theirs: readonly [Id, Id] | undefined, seed: string): string | undefined {
  const [x, y] = [mine[0], mine[1] ?? mine[0]];
  if (!x || !y) return undefined;
  const lines = pickBanter(c, 'banter-settled', [x, y], theirs ?? [x, y], seed, `try|${x}|${y}`);
  return (lines.find((l) => l.who === 'a') ?? lines[0])?.text;
}

/** Shared with the "Temperaments" sheet of a finished Tender. */
export function TemperamentPicker({ value, onChange, look, theirs, seed }: {
  value: readonly Id[]; onChange(v: Id[]): void; look: HeroLook; theirs: readonly [Id, Id] | undefined; seed: string;
}): JSX.Element {
  const c = useIndex();
  const [a, b] = value.map((id) => temperOf(c, id)?.name ?? '');
  const line = sampleLine(c, value, theirs, seed);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p className="font-display text-lg leading-tight font-semibold" aria-live="polite">
          {a && b ? say(WIZARD.mostly, { a, b }) : a ? say(WIZARD.mostlyOne, { a }) : say(WIZARD.mostlyNone)}
        </p>
        {a && b && <Button size="sm" variant="ghost" className="flex-none whitespace-nowrap" icon={ArrowLeftRight} onClick={() => { onChange([value[1]!, value[0]!]); sfx.play('slide', { volume: 0.5 }); }}>{say(WIZARD.swapOrder)}</Button>}
      </div>
      <div role="group" aria-label="Temperaments" className="grid grid-cols-2 gap-2.5">
        {temperaments(c).map((t) => {
          const at = value.indexOf(t.id);
          const on = at >= 0;
          return (
            <button
              key={t.id} type="button" aria-pressed={on} onClick={() => { onChange(toggleTemperament(value, t.id)); sfx.play('pop', { volume: 0.5 }); }}
              className={cx(
                'relative flex min-h-22 flex-col gap-1 rounded-card border-2 p-3 text-left shadow-card transition-[border-color,background-color,scale] active:scale-[.97]',
                on ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
              )}
            >
              <span className="pr-6 font-display text-lg leading-tight font-semibold">{t.name}</span>
              <span className="text-sm leading-snug text-ink-2">{t.blurb}</span>
              {on && <span aria-hidden className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-ink">{at + 1}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex min-h-16 items-end gap-2">
        <HeroPortrait look={look} size={52} expression="grin" />
        <AnimatePresence mode="popLayout" initial={false}>
          {line && (
            <motion.p
              key={line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
              className="mb-2 min-w-0 rounded-card rounded-bl-md bg-surface px-3.5 py-2.5 text-[0.9375rem] leading-snug shadow-card" data-testid="sample-line"
            >
              {line}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function TemperamentsStep({ draft, change, theirs, react }: StepProps): JSX.Element {
  return (
    <TemperamentPicker
      value={draft.temperaments} look={draft.look} seed={draft.seed} theirs={theirs?.temperaments}
      onChange={(v) => { change({ temperaments: v }); react(v.length === 2 ? 'grin' : 'calm'); }}
    />
  );
}
