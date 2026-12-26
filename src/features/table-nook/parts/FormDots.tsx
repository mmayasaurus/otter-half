// The last few games as marks, newest on the right, with the same said in words.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useHub } from '../data/useHub';
import type { Pair } from '../data/useHub';
import type { FormMark } from '../logic/records';
import { Mark, markOf } from './Marks';

const COUNT = ['', 'Last one', 'Last two', 'Last three', 'Last four', 'Last five', 'Last six', 'Last seven', 'Last eight', 'Last nine', 'Last ten'];

/** `form` is newest first, as the records keep it. */
export function formText(form: readonly FormMark[], names: Record<string, string>): string {
  const said = [...form].reverse().map((m) => (m === 'draw' ? 'drawn' : (names[m] ?? 'someone')));
  return `${COUNT[form.length] ?? 'Recent games'}, oldest first: ${said.join(', ')}`;
}

export function FormDots({ pair, form, size = 12 }: { pair: Pair; form: readonly FormMark[]; size?: number }) {
  const { names } = useHub();
  const still = useReducedMotion();
  if (form.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={formText(form, names)}>
      {[...form].reverse().map((who, i) => (
        <motion.span
          key={form.length - i}
          className="inline-flex"
          initial={still ? false : { opacity: 0, scale: 0.2 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.04, duration: 0.18 }}
        >
          <Mark kind={who === 'draw' ? 'draw' : markOf(pair, who)} color={pair.find((m) => m.id === who)?.color} size={size} />
        </motion.span>
      ))}
    </span>
  );
}
